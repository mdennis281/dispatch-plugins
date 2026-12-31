import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, type Frame } from "../src/protocol.js";
import { Hub, type Sink } from "../src/server/hub.js";
import { Session } from "../src/server/session.js";
import { fakeModule, until } from "./helpers.js";

function rig() {
  let changes = 0;
  const hub = new Hub({ prefs: () => DEFAULT_PREFS, host: async () => ({ shells: [], defaultShell: "" }), changed: () => changes++ });
  const pty = fakeModule();
  let n = 0;
  const start = () => {
    const s = new Session({
      id: `s${++n}`, projectId: "p", shell: { id: "bash", label: "bash", kind: "bash", file: "bash", args: [] }, cwd: "/", cols: 40, rows: 5,
      scrollback: 100, env: {}, pty, colors: () => undefined, events: hub,
    });
    hub.add(s);
    return { s, pty: pty.last() };
  };
  return { hub, start, changes: () => changes };
}

const size = { cols: 40, rows: 5 };

/** A page that reads as fast as the test lets it. */
function page() {
  const frames: Frame[] = [];
  let drain = () => {};
  const sink: Sink & { writableLength: number; ended: boolean } = {
    writableLength: 0,
    ended: false,
    write: (chunk) => void frames.push(JSON.parse(chunk) as Frame),
    onDrain: (fn) => void (drain = fn),
    end() {
      this.ended = true;
    },
  };
  const of = <T extends Frame["t"]>(t: T) => frames.filter((f): f is Extract<Frame, { t: T }> => f.t === t);
  return { frames, sink, of, drain: () => drain(), text: () => of("o").map((f) => f.d).join("") };
}

describe("Hub", () => {
  it("sends a new page the screen, then what follows, in order and with its offsets", async () => {
    const { hub, start } = rig();
    const { s, pty } = start();
    pty.print("$ ");
    const p = page();
    const stop = await hub.open(p.sink, [{ s: "s1" }]);
    await until("the screen", () => p.of("snap").length === 1);
    expect(p.frames[0]).toMatchObject({ t: "hello", sessions: [{ id: "s1" }] });
    expect(p.of("snap")[0]).toMatchObject({ n: 2, cols: 40, rows: 5 });
    pty.print("ls");
    s.resize(80, 24);
    pty.print("\r\n");
    await until("the output", () => p.text() === "ls\r\n");
    // What was printed for the old size came before the new one.
    expect(p.frames.filter((f) => f.t === "o" || f.t === "size").map((f) => f.t)).toEqual(["o", "size", "o"]);
    expect(p.of("o").at(-1)!.n).toBe(6);
    stop();
    expect(p.sink.ended).toBe(true);
  });

  it("sends a page that comes back only what it missed, or the screen when that is gone", async () => {
    const { hub, start } = rig();
    const { pty } = start();
    pty.print("one two");
    const back = page();
    await hub.open(back.sink, [{ s: "s1", from: { n: 4, ...size } }]);
    expect(back.text()).toBe("two");
    expect(back.of("snap")).toEqual([]);
    // At another size, what it has and what it missed do not fit together.
    const other = page();
    await hub.open(other.sink, [{ s: "s1", from: { n: 4, cols: 41, rows: 5 } }]);
    await until("the screen", () => other.of("snap").length === 1);
    expect(other.text()).toBe("");
    pty.print("x".repeat(600_000));
    pty.print("end");
    const late = page();
    await hub.open(late.sink, [{ s: "s1", from: { n: 4, ...size } }]);
    await until("the screen", () => late.of("snap").length === 1);
    expect(late.of("snap")[0]!.d.length).toBeLessThan(10_000);
    hub.dispose();
  });

  it("clears a page that had the terminal off screen, and one whose snapshot was under way", async () => {
    const { hub, start } = rig();
    const { s, pty } = start();
    pty.print("old\r\n".repeat(20));
    const n = s.log.end;
    const p = page();
    await hub.open(p.sink, [{ s: "s1" }]);
    hub.clear(s);
    const away = page();
    await hub.open(away.sink, [{ s: "s1", from: { n, ...size } }]);
    for (const { of } of [p, away]) {
      await until("the screen", () => of("snap").length > 0);
      expect(of("snap").map((f) => f.d).join("")).not.toContain("old");
      expect(of("o")).toEqual([]);
    }
    // From after it, only what is new.
    const back = page();
    const { n: seen } = away.of("snap")[0]!;
    pty.print("new");
    await hub.open(back.sink, [{ s: "s1", from: { n: seen, ...size } }]);
    expect(back.text()).toBe("new");
    hub.dispose();
  });

  it("queues nothing for a page that does not read, and catches it up when it does", async () => {
    const { hub, start } = rig();
    const { pty } = start();
    const p = page();
    await hub.open(p.sink, [{ s: "s1", from: { n: 0, ...size } }]);
    p.sink.writableLength = 2 * 1024 * 1024;
    const before = p.frames.length;
    for (let i = 0; i < 20; i++) pty.print("y\r\n".repeat(20_000));
    pty.print("last");
    await new Promise((r) => setTimeout(r, 60));
    expect(p.frames.length).toBe(before);
    p.sink.writableLength = 0;
    p.drain();
    await until("the screen", () => p.of("snap").length === 1);
    expect(p.of("snap")[0]!.d).toContain("last");
    expect(p.of("o")).toEqual([]);
    hub.dispose();
  });

  it("says that something happened where a page is not looking, once a second at most", async () => {
    const { hub, start } = rig();
    const { pty } = start();
    const p = page();
    await hub.open(p.sink, []);
    pty.print("a");
    await until("the news", () => p.of("act").length === 1);
    pty.print("b");
    pty.print("\x07");
    await until("the bell", () => p.of("act").some((f) => f.bell));
    await new Promise((r) => setTimeout(r, 30));
    expect(p.of("act")).toHaveLength(2);
    expect(p.text()).toBe("");
    hub.dispose();
  });

  it("copies where the terminal is on screen, and not again when its output is sent again", async () => {
    const { hub, start } = rig();
    const { s, pty } = start();
    const [on, off] = [page(), page()];
    await hub.open(on.sink, [{ s: "s1" }]);
    await hub.open(off.sink, []);
    await until("the screen", () => on.of("snap").length === 1);
    pty.print("\x1b]52;c;aGk=\x07");
    await s.snapshot();
    expect(on.of("copy")).toEqual([{ t: "copy", s: "s1", d: "aGk=" }]);
    // Shown there later, it is sent the output with the sequence in it, and nothing to copy.
    hub.view((off.frames[0] as Extract<Frame, { t: "hello" }>).view)!.attach({ s: "s1", from: { n: 0, ...size } });
    expect(off.text()).toContain("aGk=");
    expect(off.of("copy")).toEqual([]);
    hub.dispose();
  });

  it("rings once a second at most, and not at all for a page that is behind", async () => {
    const { hub, start } = rig();
    const { s, pty } = start();
    const [on, off, slow] = [page(), page(), page()];
    await hub.open(on.sink, [{ s: "s1" }]);
    await hub.open(off.sink, []);
    await hub.open(slow.sink, [{ s: "s1" }]);
    await until("the screens", () => on.of("snap").length === 1 && slow.of("snap").length === 1);
    slow.sink.writableLength = 50_000_000;
    pty.print("\x07".repeat(20_000));
    await s.snapshot();
    expect(on.of("bell")).toHaveLength(1);
    expect(off.of("act").filter((f) => f.bell)).toHaveLength(1);
    expect(slow.of("bell")).toEqual([]);
    // Off the screen a moment later, the next one is marked on its tab.
    hub.view((on.frames[0] as Extract<Frame, { t: "hello" }>).view)!.detach("s1");
    pty.print("\x07");
    await s.snapshot();
    expect(on.of("act").filter((f) => f.bell)).toHaveLength(1);
    hub.dispose();
  });

  it("says when a shell stops running, and nothing of its changes of title", async () => {
    const { start, changes } = rig();
    const { s, pty } = start();
    pty.print("\x1b]0;a title\x07");
    await s.snapshot();
    expect(s.info.title).toBe("a title");
    expect(changes()).toBe(1);
    pty.exit(1);
    expect(changes()).toBe(2);
    s.close();
    // Closed, and still printing its last.
    pty.print("bye");
    expect(changes()).toBe(3);
  });

  it("tells every page when a terminal is gone", async () => {
    const { hub, start, changes } = rig();
    const { s } = start();
    const [a, b] = [page(), page()];
    await hub.open(a.sink, [{ s: "s1" }]);
    await hub.open(b.sink, []);
    s.close();
    expect(a.of("gone")).toEqual([{ t: "gone", s: "s1" }]);
    expect(b.of("gone")).toHaveLength(1);
    expect(hub.size).toBe(0);
    expect(changes()).toBe(2);
  });
});
