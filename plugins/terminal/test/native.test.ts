import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { loadPty, materialize, release } from "../src/server/native.js";
import { terminalEnv } from "../src/server/env.js";
import { Session } from "../src/server/session.js";
import { findShells, pickShell, thisMachine } from "../src/server/shells.js";
import { events, until } from "./helpers.js";

const plugin = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = mkdtempSync(join(tmpdir(), "terminal-native-"));
afterAll(() => {
  try {
    rmSync(root, { recursive: true, force: true });
  } catch {
    /* Windows keeps the loaded addon until this process ends */
  }
});

const walk = (dir: string, prefix = ""): string[] =>
  readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(dir, `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  );

it("ships exactly the files that were fetched", () => {
  const sources = JSON.parse(readFileSync(join(plugin, "native", "SOURCES.json"), "utf8")) as Record<string, { files: Record<string, string> }>;
  expect(Object.keys(sources)).toHaveLength(6);
  for (const [platform, { files }] of Object.entries(sources)) {
    const dir = join(plugin, "native", platform);
    expect(walk(dir).sort()).toEqual(Object.keys(files).sort());
    for (const [file, sha] of Object.entries(files)) {
      expect(createHash("sha256").update(readFileSync(join(dir, file))).digest("hex"), `${platform}/${file}`).toBe(sha);
    }
  }
});

it("makes its copy again when somebody has changed it", () => {
  const source = join(plugin, "native", "linux-x64");
  const cache = join(root, "tampered");
  const dir = materialize(source, cache);
  writeFileSync(join(dir, "lib", "index.js"), "throw new Error('not node-pty')");
  expect(materialize(source, cache)).toBe(dir);
  expect(readFileSync(join(dir, "lib", "index.js"))).toEqual(readFileSync(join(source, "lib", "index.js")));
});

it("clears away old copies, but none that a running Dispatch has loaded", () => {
  const cache = join(root, "swept");
  const old = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const gone = spawnSync(process.execPath, ["-e", ""]).pid;
  const make = (name: string, pid?: number) => {
    mkdirSync(join(cache, name), { recursive: true });
    utimesSync(join(cache, name), old, old);
    if (pid) writeFileSync(join(cache, `${name}.${pid}.in-use`), "");
  };
  make("unmarked");
  make("ended", gone);
  make("running", process.pid);
  const dir = materialize(join(plugin, "native", "linux-x64"), cache);
  expect(existsSync(dir)).toBe(true);
  expect(readdirSync(cache).sort()).toEqual([`${basename(dir)}`, `${basename(dir)}.${process.pid}.in-use`, "running", `running.${process.pid}.in-use`].sort());
});

it.runIf(process.platform === "win32")("leaves the pid of a shell that is being killed alone", () => {
  let ended = 0;
  let kills = 0;
  const pty = () => ({ _agent: { _innerPid: 42, inSocket: { destroy: () => ended++ } }, kill: () => kills++ });
  const killed = pty();
  release(killed as never, true);
  expect([killed._agent._innerPid, kills, ended]).toEqual([42, 0, 1]);
  const exited = pty();
  release(exited as never, false);
  expect([exited._agent._innerPid, kills, ended]).toEqual([0, 1, 2]);
});

describe("a real shell", () => {
  it.runIf(process.platform === "win32")("leaves nothing behind when it exits by itself", async () => {
    const pty = loadPty(plugin, join(root, "live"));
    const conhosts = () => {
      const query = `@(Get-CimInstance Win32_Process -Filter "ParentProcessId=${process.pid}" | Where-Object Name -match 'conhost|OpenConsole').Count`;
      return Number(spawnSync("powershell.exe", ["-NoProfile", "-Command", query], { encoding: "utf8" }).stdout);
    };
    const pipes = () => process.getActiveResourcesInfo().filter((r) => r === "PipeWrap" || r === "MessagePort").length;
    const before = { conhosts: conhosts(), pipes: pipes() };
    const sessions = [0, 1, 2].map(
      (n) =>
        new Session({
          id: `exits-${n}`, projectId: "p", shell: { id: "cmd", label: "cmd", kind: "cmd", file: "cmd.exe", args: ["/c", "exit 3"] }, cwd: root,
          cols: 80, rows: 24, scrollback: 100, env: terminalEnv(process.env, "0"), pty, colors: () => undefined, events: events(),
        }),
    );
    await until("the exits", () => sessions.every((s) => s.info.exitCode === 3));
    await until("the workers to end", () => pipes() <= before.pipes);
    await until("the consoles to end", () => conhosts() <= before.conhosts);
  });

  it.runIf(process.platform === "win32")("says why a shell could not be started", async () => {
    const file = join(root, "not-a-program.txt");
    writeFileSync(file, "hello");
    const ev = events();
    const session = new Session({
      id: "fails", projectId: "p", shell: { id: "custom", label: "custom", kind: "other", file, args: [] }, cwd: root,
      cols: 80, rows: 24, scrollback: 100, env: terminalEnv(process.env, "0"), pty: loadPty(plugin, join(root, "live")), colors: () => undefined, events: ev,
    });
    await until("its end", () => session.info.status === "exited");
    expect(session.info.error).toMatch(/cannot create process/i);
    // The exit, and then the reason.
    expect(ev.infos).toBe(2);
    session.close();
  });

  it.runIf(process.platform !== "win32")("says so when a signal killed it", async () => {
    const pty = loadPty(plugin, join(root, "live"));
    const ev = events();
    const session = new Session({
      id: "killed", projectId: "p", shell: { id: "sh", label: "sh", kind: "other", file: "/bin/sh", args: ["-c", "sleep 2; kill -9 $$"] }, cwd: root,
      cols: 80, rows: 24, scrollback: 100, env: terminalEnv(process.env, "0"), pty, colors: () => undefined, events: ev,
    });
    await until("its end", () => session.info.status === "exited");
    expect(session.info.exitCode).toBe(137);
    // The PTY's own end can come after the shell's.
    await new Promise((r) => setTimeout(r, 200));
    expect(session.info.error).toBeUndefined();
    expect(ev.gones).toEqual([]);
    session.close();
  });

  it("runs a command, takes a resize, and dies when closed", async () => {
    const pty = loadPty(plugin, join(root, "live"));
    // cmd on Windows: it is there on every one, and starts in a tenth of PowerShell's time.
    const shell = pickShell(await findShells({ ...thisMachine, wsl: async () => [] }, ""), process.platform === "win32" ? "cmd" : "bash")!;
    const ev = events();
    const session = new Session({
      id: "real",
      projectId: "p",
      shell,
      cwd: root,
      cols: 80,
      rows: 24,
      scrollback: 1000,
      env: terminalEnv(process.env, "0"),
      pty,
      colors: () => undefined,
      events: ev,
    });
    expect(session.info.error).toBeUndefined();
    let all = "";
    const read = () => (all = session.log.since(session.log.start) ?? "");
    // Split, so that the echo of the command is not taken for its output.
    session.input(process.platform === "win32" ? "echo to^gether\r" : "echo to''gether\r", "t", 1);
    await until("the command's output", () => read().includes("together"));
    session.resize(100, 30);
    session.input(process.platform === "win32" ? "mode con\r" : "stty size\r", "t", 2);
    await until("the new size", () => (process.platform === "win32" ? /\b100\b/ : /30 100/).test(read()));
    expect((await session.snapshot()).data).toContain("together");
    session.close();
    expect(ev.gones).toEqual([session]);
    expect(all.length).toBeGreaterThan(0);
  });
});
