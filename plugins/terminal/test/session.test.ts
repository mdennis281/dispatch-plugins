import { Terminal } from "@xterm/headless";
import { describe, expect, it, vi } from "vitest";
import { terminalEnv } from "../src/server/env.js";
import { OutputLog } from "../src/server/log.js";
import { cwdFromUrl, rgbReply, Session, type SessionOptions } from "../src/server/session.js";
import { findShells, parseWslList, pickShell, splitCommand, type Machine } from "../src/server/shells.js";
import { events, fakeModule } from "./helpers.js";

function open(more: Partial<SessionOptions> = {}) {
  const pty = fakeModule();
  const ev = events();
  const session = new Session({
    id: "s1",
    projectId: "p1",
    shell: { id: "bash", label: "bash", kind: "bash", file: "bash", args: [] },
    cwd: "/",
    cols: 40,
    rows: 5,
    scrollback: 100,
    env: { TERM: "xterm-256color" },
    pty,
    colors: () => ({ fg: "#ffffff", bg: "#0a0c0f", cursor: "#e5a33c" }),
    events: ev,
    ...more,
  });
  return { session, pty, ev };
}

describe("OutputLog", () => {
  it("gives what came after an offset, and says when it no longer has it", () => {
    const log = new OutputLog(10);
    log.push("hello ");
    log.push("world");
    expect(log.end).toBe(11);
    expect(log.since(11)).toBe("");
    expect(log.since(6)).toBe("world");
    expect(log.since(8)).toBe("rld");
    // The first chunk went to stay inside 10.
    expect(log.since(0)).toBeUndefined();
    expect(log.since(12)).toBeUndefined();
    log.push("a chunk longer than the whole log");
    expect(log.since(11)).toBe("a chunk longer than the whole log");
  });
});

describe("Session", () => {
  it("snapshots the screen as of an offset, modes and alternate screen included", async () => {
    const { session, pty } = open();
    pty.last().print("before\r\n\x1b[?1049h\x1b[?2004hin vim");
    const taken = session.snapshot();
    pty.last().print(" and later");
    const snap = await taken;
    expect(snap.data).toContain("in vim");
    expect(snap.data).toContain("\x1b[?1049h");
    expect(snap.data).toContain("\x1b[?2004h");
    expect(snap.data).not.toContain("and later");
    expect(session.log.since(snap.offset)).toBe(" and later");
  });

  it("carries over what the serializer leaves out: the region, the mouse's encoding and the cursor", async () => {
    const { session, pty } = open();
    const redrawn = async () => {
      const { data, cols, rows } = await session.snapshot();
      const page = new Terminal({ cols, rows, allowProposedApi: true });
      // What a page showed before must not show through.
      await new Promise<void>((r) => page.write("\x1b[?25l", r));
      page.reset();
      await new Promise<void>((r) => page.write(data, r));
      return page;
    };
    const core = (t: Terminal) => (t as unknown as { _core: any })._core;
    const lines = (t: Terminal) => Array.from({ length: t.rows }, (_, y) => t.buffer.active.getLine(t.buffer.active.baseY + y)!.translateToString(true));

    pty.last().print("$ ");
    expect(core(await redrawn()).coreService.isCursorHidden).toBe(false);

    // A status line at the bottom, and a program that scrolls what is above it.
    pty.last().print("\x1b[?1049h\x1b[?1000h\x1b[?1006h\x1b[?25l\x1b[4 q\x1b[5;1Hstatus\x1b[1;4r\x1b[4;1Hlast");
    const page = await redrawn();
    expect(core(page).coreMouseService.activeEncoding).toBe("SGR");
    expect(core(page).coreService.isCursorHidden).toBe(true);
    expect(core(page).coreService.decPrivateModes).toMatchObject({ cursorStyle: "underline", cursorBlink: false });
    expect(page.buffer.active).toMatchObject({ cursorX: 4, cursorY: 3 });
    await new Promise<void>((r) => page.write("\r\nmore", r));
    expect(lines(page)).toEqual(["", "", "last", "more", "status"]);

    // Origin mode counts from the region's top.
    pty.last().print("\x1b[2;4r\x1b[?6h\x1b[2;3H");
    expect((await redrawn()).buffer.active).toMatchObject({ cursorX: 2, cursorY: 2 });
  });

  it("carries over a sequence that was cut in two", async () => {
    const { session, pty } = open();
    for (const [start, end] of [["\x1b[38;5;", "12mred"], ["\x1b]0;a ti", "tle\x07red"], ["\x1b", "[31mred"]] as const) {
      pty.last().print(`\x1b[32mgreen${start}`);
      expect((await session.snapshot()).data.endsWith(start)).toBe(true);
      pty.last().print(end);
      expect((await session.snapshot()).data.endsWith(start)).toBe(false);
    }
    // In more pieces than two.
    for (const piece of ["\x1b[3", "8;5", ";1"]) pty.last().print(piece);
    expect((await session.snapshot()).data.endsWith("\x1b[38;5;1")).toBe(true);
    // A string nobody ends is given up, and what follows is not taken for the start of one.
    pty.last().print("\x1bPq");
    for (let i = 0; i < 20; i++) pty.last().print("#".repeat(5000));
    expect((await session.snapshot()).data).not.toContain("#");
    pty.last().print("\x1b[1");
    expect((await session.snapshot()).data.endsWith("\x1b[1")).toBe(true);
  });

  it("answers a program's questions itself, once, and in the page's colours", async () => {
    const { session, pty } = open();
    pty.last().print("ab\x1b[6n\x1b[c\x1b]11;?\x07");
    await session.snapshot();
    expect(pty.last().typed).toEqual(["\x1b[1;3R", expect.stringMatching(/^\x1b\[\?[\d;]+c$/), "\x1b]11;rgb:0a0a/0c0c/0f0f\x1b\\"]);
  });

  it("takes each input once, however often it is sent", () => {
    const { session, pty } = open();
    session.input("l", "page-a", 1);
    session.input("l", "page-a", 1);
    session.input("s", "page-a", 2);
    session.input("x", "page-b", 1);
    expect(pty.last().typed).toEqual(["l", "s", "x"]);
  });

  it("makes a shell that prints faster than it can be read wait", async () => {
    const { session, pty } = open();
    pty.last().print("y\r\n".repeat(500_000));
    expect(pty.last().paused).toBe(true);
    await session.snapshot();
    expect(pty.last().paused).toBe(false);
  });

  it("resizes in turn with the output", async () => {
    const { session, pty } = open();
    const before = session.snapshot();
    session.resize(80, 24);
    session.resize(80, 24);
    expect(await before).toMatchObject({ cols: 40, rows: 5 });
    expect(await session.snapshot()).toMatchObject({ cols: 80, rows: 24 });
    expect(pty.last().sizes).toEqual([[80, 24]]);
  });

  it("stays, with its code, when the shell fails or ends at once; and can be started again", () => {
    const { session, pty, ev } = open();
    pty.last().exit(0);
    expect(session.info).toMatchObject({ status: "exited", exitCode: 0 });
    expect(ev.gones).toEqual([]);
    session.restart();
    expect(session.info.status).toBe("running");
    expect(session.info).not.toHaveProperty("exitCode");
    expect(pty.made).toHaveLength(2);
    // The first shell's last words must not close the second.
    pty.made[0]!.exit(1);
    expect(session.info.status).toBe("running");
    session.close();
    session.close();
    expect(pty.last().killed).toBe(true);
    expect(ev.gones).toEqual([session]);
  });

  it("takes no directory on another machine from what is printed", async () => {
    const { session, pty } = open();
    const urls = ["file:////evil/share", "file://host/%5C%5Cevil/share", "file://host/%5Cevil/share"];
    pty.last().print(["\\\\evil\\share", "//evil/share", "\\/evil/share", "\\\\?\\UNC\\evil\\share"].map((p) => `\x1b]9;9;${p}\x07\x1b]9;9;"${p}"\x07`).join(""));
    pty.last().print(urls.map((u) => `\x1b]7;${u}\x07`).join(""));
    await session.snapshot();
    expect(session.info.cwd).toBe("/");
    pty.last().print("\x1b]9;9;C:\\src\x07");
    await session.snapshot();
    expect(session.info.cwd).toBe("C:\\src");
  });

  it("tells of a title that keeps changing now and then, and of the last one", async () => {
    const { session, pty, ev } = open();
    for (let i = 0; i <= 5000; i++) pty.last().print(`\x1b]0;line ${i}\x07`);
    await session.snapshot();
    expect(ev.infos).toBeLessThan(20);
    const before = ev.infos;
    await new Promise((r) => setTimeout(r, 150));
    expect(ev.infos).toBeGreaterThan(before);
    expect(session.info.title).toBe("line 5000");
  });

  it("hands on what a program copies, and does not let one read", async () => {
    const { session, pty, ev } = open();
    pty.last().print("\x1b]52;c;aGk=\x07\x1b]52;c;?\x07");
    await session.snapshot();
    expect(ev.copies).toEqual(["aGk="]);
    expect(pty.last().typed).toEqual([]);
  });

  it("snapshots a screen made narrower as it shows, rewrapped only where ConPTY does that", async () => {
    const shown = async (print: string, windowsBuild?: number) => {
      const { session, pty } = open({ windowsBuild });
      pty.last().print(print);
      session.resize(20, 5);
      const page = new Terminal({ cols: 20, rows: 5, allowProposedApi: true });
      const { data } = await session.snapshot();
      await new Promise<void>((r) => page.write(data, r));
      session.resize(40, 5);
      const wide = (await session.snapshot()).data;
      return { rows: [0, 1, 2].map((y) => page.buffer.active.getLine(y)!.translateToString(true)), y: page.buffer.active.cursorY, wide };
    };
    const line = "x".repeat(33);
    const cut = ["x".repeat(20), "$", ""];
    const wrapped = ["x".repeat(20), "x".repeat(13), "$"];
    expect(await shown(`${line}\r\n$`, 19045)).toMatchObject({ rows: cut, y: 1 });
    expect(await shown(`${line}\r\n$`, 26200)).toMatchObject({ rows: wrapped, y: 2 });
    expect(await shown(`${line}\r\n$`)).toMatchObject({ rows: wrapped, y: 2 });
    // The alternate screen is never rewrapped. What is past the edge is there again on a wider one.
    const alt = await shown(`\x1b[?1049h\x1b[H${line}\r\n$`);
    expect(alt).toMatchObject({ rows: cut, y: 1 });
    expect(alt.wide).toContain(line);
  });

  it("does not take the end of a PTY for a shell that could not start", () => {
    const { session, pty } = open();
    pty.last().fail("EAGAIN");
    pty.last().fail("EIO");
    pty.last().exit(1);
    pty.last().fail("EIO");
    expect(session.info).toMatchObject({ status: "exited", exitCode: 1 });
    expect(session.info.error).toBeUndefined();
    pty.last().fail("EBADF");
    expect(session.info.error).toBe("read EBADF");
  });

  it("goes when its shell ends well, and stays when a signal killed it", () => {
    vi.useFakeTimers();
    try {
      const [well, killed] = [open(), open()];
      vi.advanceTimersByTime(5000);
      well.pty.last().exit(0, 0);
      expect(well.ev.gones).toEqual([well.session]);
      killed.pty.last().exit(0, 9);
      expect(killed.ev.gones).toEqual([]);
      expect(killed.session.info).toMatchObject({ status: "exited", exitCode: 137 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("follows the title and the directory", async () => {
    const { session, pty } = open();
    pty.last().print("\x1b]0;vim notes.md\x07\x1b]7;file://box/srv/my%20app\x07\x07");
    await session.snapshot();
    expect(session.info.title).toBe("vim notes.md");
    expect(session.info.cwd).toBe(process.platform === "win32" ? "/srv/my app" : "/srv/my app");
  });
});

it("reads a directory out of a file: URL", () => {
  expect(cwdFromUrl("file://host/home/me/a%20b", "linux")).toBe("/home/me/a b");
  expect(cwdFromUrl("file:///C:/Users/me", "win32")).toBe("C:/Users/me");
  expect(cwdFromUrl("file://host/c/Users/me", "win32")).toBe("C:/Users/me");
  expect(cwdFromUrl("https://example.com/", "linux")).toBeUndefined();
  expect(cwdFromUrl("not a url", "linux")).toBeUndefined();
  expect(rgbReply("#102030")).toBe("rgb:1010/2020/3030");
  expect(rgbReply("red")).toBeUndefined();
});

it("starts a terminal without the server's own variables", () => {
  const env = terminalEnv(
    { PATH: "/bin", DISPATCH_DATA_DIR: "/d", CM_PORT: "1", CLAUDECODE: "1", NODE_OPTIONS: "--x", npm_config_x: "1", TMUX: "1", HOME: "/h" },
    "1.2.3",
    "linux",
  );
  expect(env).toEqual({
    PATH: "/bin",
    HOME: "/h",
    TERM: "xterm-256color",
    COLORTERM: "truecolor",
    TERM_PROGRAM: "Dispatch",
    TERM_PROGRAM_VERSION: "1.2.3",
    LANG: "C.UTF-8",
  });
});

describe("shells", () => {
  const machine = (over: Partial<Machine>): Machine => ({
    platform: "linux",
    env: {},
    exists: () => true,
    wsl: async () => [],
    etcShells: () => "",
    ...over,
  });

  it("puts a person's own shell first, and leaves out what is not one to sit in", async () => {
    const shells = await findShells(
      machine({
        env: { SHELL: "/usr/bin/fish" },
        etcShells: () => "# comment\n/bin/sh\n/bin/bash\n/usr/bin/bash\n/usr/bin/tmux\n/usr/bin/fish\n",
        exists: (p) => p !== "/bin/zsh",
      }),
      "",
    );
    expect(shells.map((s) => s.file)).toEqual(["/usr/bin/fish", "/bin/bash"]);
    expect(shells[0]!.args).toEqual([]);
  });

  it("takes bash over the sh that /etc/shells names first, where nobody said which", async () => {
    const etcShells = () => "/bin/sh\n/usr/bin/sh\n/bin/bash\n/usr/bin/bash\n/bin/dash\n";
    const names = async (over: Partial<Machine>) => (await findShells(machine({ etcShells, ...over }), "")).map((s) => s.file);
    expect((await names({ exists: (p) => p !== "/bin/zsh" }))[0]).toBe("/bin/bash");
    expect((await names({ env: { SHELL: "/bin/sh" } }))[0]).toBe("/bin/sh");
    expect(await names({ exists: (p) => p === "/bin/sh" })).toEqual(["/bin/sh"]);
  });

  it("makes a login shell on a Mac, for its PATH", async () => {
    const [zsh] = await findShells(machine({ platform: "darwin", env: { SHELL: "/bin/zsh" } }), "");
    expect(zsh).toMatchObject({ id: "zsh", args: ["-l"] });
  });

  it("lists Windows shells, each WSL distribution, and a custom one", async () => {
    const shells = await findShells(
      machine({
        platform: "win32",
        env: { ProgramFiles: "C:\\PF", SystemRoot: "C:\\W", ComSpec: "C:\\W\\cmd.exe" },
        wsl: async () => ["Ubuntu"],
      }),
      '"C:\\Program Files\\nu\\nu.exe" --login',
    );
    expect(shells.map((s) => s.id)).toEqual(["pwsh", "powershell", "git-bash", "cmd", "wsl:Ubuntu", "custom"]);
    expect(shells.at(-1)).toMatchObject({ label: "nu", file: "C:\\Program Files\\nu\\nu.exe", args: ["--login"] });
    expect(pickShell(shells, "gone", "cmd")?.id).toBe("cmd");
    expect(pickShell(shells, "gone")?.id).toBe("pwsh");
  });

  it("reads wsl.exe in either encoding", () => {
    expect(parseWslList(Buffer.from("Ubuntu\r\ndocker-desktop\r\nDebian\r\n", "utf16le"))).toEqual(["Ubuntu", "Debian"]);
    expect(parseWslList(Buffer.from("Ubuntu\n"))).toEqual(["Ubuntu"]);
    expect(splitCommand('  a "b c"  d')).toEqual(["a", "b c", "d"]);
  });
});
