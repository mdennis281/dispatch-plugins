import { Terminal } from "@xterm/headless";
import { describe, expect, it, vi } from "vitest";
import type { Frame, SessionInfo } from "../src/protocol.js";
import * as L from "../src/client/layout.js";
import { cut, Link, type Viewer } from "../src/client/link.js";
import { Popouts } from "../src/client/popouts.js";
import { restoreShell } from "../src/client/shell-cache.js";
import { resetInTurn, resizeInTurn } from "../src/client/redraw.js";
import { FIXED, schemeFor } from "../src/client/schemes.js";
import { cleanTitle } from "../src/client/titles.js";
import { commandFor, letterOf } from "../src/client/keys.js";
import { until } from "./helpers.js";

describe("layout", () => {
  const three = ["a", "b", "c"].reduce((l, s) => L.add(l, s), L.EMPTY);

  it("adds, splits and removes, moving the focus to the neighbour", () => {
    expect(three.tabs.map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(three.active).toBe("c");
    let l = L.split(three, "b", "d", "row");
    l = L.split(l, "d", "e", "col");
    expect(L.leaves(L.tabOf(l, "b")!.root)).toEqual(["b", "d", "e"]);
    expect(L.activeTab(l)).toMatchObject({ id: "b", active: "e" });
    l = L.remove(l, "e");
    expect(L.activeTab(l)!.active).toBe("d");
    l = L.remove(L.remove(l, "d"), "b");
    expect(l.tabs.map((t) => t.id)).toEqual(["a", "c"]);
    expect(l.active).toBe("c");
    expect(L.remove(L.remove(l, "a"), "c")).toEqual({ tabs: [], active: "" });
  });

  it("moves a session that has a tab into a split, rather than showing it twice", () => {
    const l = L.split(three, "a", "c", "row");
    expect(l.tabs.map((t) => L.leaves(t.root))).toEqual([["a", "c"], ["b"]]);
    expect(L.split(three, "a", "a", "row").tabs).toHaveLength(3);
  });

  it("never gives two tabs one id", () => {
    let l = L.split(L.add(L.EMPTY, "a"), "a", "b", "row");
    l = L.add(L.remove(l, "a"), "a");
    expect(new Set(l.tabs.map((t) => t.id)).size).toBe(2);
    // Split and moved out once more, both of the ids it had are taken.
    l = L.split(l, "a", "c", "row");
    l = L.add(L.remove(l, "a"), "a");
    expect(new Set(l.tabs.map((t) => t.id)).size).toBe(3);
    expect(L.activeTab(l)!.active).toBe("a");
  });

  it("follows what is really running", () => {
    const l = L.reconcile(L.split(three, "a", "x", "col"), ["x", "c", "new"]);
    expect(l.tabs.map((t) => L.leaves(t.root))).toEqual([["x"], ["c"], ["new"]]);
    expect(L.reconcile(l, [])).toEqual({ tabs: [], active: "" });
    expect(L.reconcile(L.EMPTY, ["z"]).active).toBe("z");
  });

  it("steps, moves and sizes", () => {
    expect(L.stepTab(three, 1).active).toBe("a");
    expect(L.moveTab(three, "c", 0).tabs.map((t) => t.id)).toEqual(["c", "a", "b"]);
    const l = L.split(L.split(three, "a", "x", "row"), "x", "y", "col");
    expect(L.stepPane(l, 1).tabs[0]!.active).toBe("a");
    expect(L.setRatio(l, "a", "b", 0.99).tabs[0]!.root).toMatchObject({ ratio: 0.5, b: { ratio: 0.9 } });
  });

  it("reads back what it stored, and nothing else", () => {
    const l = L.split(three, "a", "x", "row");
    expect(L.parse(JSON.stringify(l))).toEqual(l);
    for (const bad of [null, "", "{}", '{"tabs":[{"id":"a","root":{"dir":"up"}}],"active":""}']) expect(L.parse(bad)).toEqual(L.EMPTY);
  });
});

it("names a terminal by what runs in it", () => {
  expect(cleanTitle("C:\\Program Files\\PowerShell\\7\\pwsh.exe")).toBe("");
  expect(cleanTitle("MINGW64:/c/Users/me/my app")).toBe("my app");
  expect(cleanTitle("~/code/dispatch")).toBe("dispatch");
  expect(cleanTitle("~")).toBe("~");
  expect(cleanTitle("me@box: ~/code")).toBe("me@box: ~/code");
  expect(cleanTitle("vim: notes")).toBe("vim: notes");
});

it("takes the app's colours, light or dark", () => {
  const read = (inset: string) => (name: string) => ({ inset, "text-primary": "#111111", accent: "#222222" })[name] ?? "";
  expect(schemeFor("dispatch", read("#eaeef3")).red).not.toBe(schemeFor("dispatch", read("#0a0c0f")).red);
  expect(schemeFor("nord", read(""))).toBe(FIXED.nord!.scheme);
});

it("cuts a paste without splitting a character", () => {
  expect(cut("ab😀", 3)).toBe("ab");
  expect(cut("ab😀", 4)).toBe("ab😀");
});

it("takes few keys from the shell, and leaves the rest", () => {
  const key = (code: string, mods: string, k = "") => ({
    code, key: k, ctrlKey: mods.includes("c"), shiftKey: mods.includes("s"), altKey: mods.includes("a"), metaKey: mods.includes("m"),
  });
  expect(commandFor(key("KeyF", "cs"), false)).toBe("find");
  expect(commandFor(key("KeyD", "as"), false)).toBe("split-row");
  expect(commandFor(key("Digit3", "as"), false)).toEqual({ tab: 2 });
  expect(commandFor(key("Minus", "c", "-"), false)).toBe("font-down");
  // The shell's: readline's search, kill and undo, and Alt+D.
  for (const k of [key("KeyR", "c"), key("KeyF", "c"), key("KeyK", "c"), key("Minus", "cs", "_"), key("KeyD", "a"), key("KeyC", "c")]) {
    expect(commandFor(k, false)).toBeUndefined();
  }
  expect(commandFor(key("KeyF", "m"), true)).toBe("find");
  expect(commandFor(key("KeyF", "c"), true)).toBeUndefined();
  // Dvorak: F is on the key marked Y, and the one marked F types U. Russian: F types А.
  expect(commandFor(key("KeyY", "cs", "F"), false)).toBe("find");
  expect(commandFor(key("KeyF", "cs", "U"), false)).toBeUndefined();
  expect(commandFor(key("KeyF", "cs", "А"), false)).toBe("find");
  expect(commandFor(key("KeyV", "m", "k"), true)).toBe("clear");
  expect([letterOf({ code: "KeyI", key: "c" }), letterOf({ code: "KeyV", key: "k" }), letterOf({ code: "KeyV", key: "." })]).toEqual(["c", "k", "."]);
  expect([letterOf({ code: "KeyC", key: "с" }), letterOf({ code: "KeyV", key: "ה" }), letterOf({ code: "Enter", key: "Enter" })]).toEqual(["c", "v", undefined]);
});

it("resizes and resets a terminal in turn with its output", async () => {
  const term = new Terminal({ cols: 10, rows: 3, allowProposedApi: true });
  const line = (y: number) => term.buffer.active.getLine(y)!.translateToString(true);
  const changes: string[] = [];
  const settle = () => new Promise<void>((r) => term.write("", r));
  // Its right edge is that of the old size.
  term.write("\x1b[999Cx");
  resizeInTurn(term as never, 20, 3, () => changes.push(`${term.cols}`));
  resizeInTurn(term as never, 20, 3, () => changes.push("again"));
  await settle();
  expect(line(0)).toBe(`${" ".repeat(9)}x`);
  expect(changes).toEqual(["20"]);
  term.write("stale");
  resetInTurn(term as never, 12, 3);
  term.write("fresh");
  await settle();
  expect([term.cols, line(0), line(1)]).toEqual([12, "fresh", ""]);
  // Half a sequence, whose other half is in the snapshot.
  term.write("\x1b[38;5;");
  resetInTurn(term as never, 12, 3);
  term.write("mended");
  await settle();
  expect(line(0)).toBe("mended");
});

it("opens three windows and no more, whoever opened them, and the same one twice", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const opened: string[] = [];
  vi.stubGlobal("window", { open: (_url: string, name: string) => (opened.push(name), { closed: false, close() {} }) });
  vi.useFakeTimers();
  try {
    const p = new Popouts("/window.html");
    p.out.set({ sessions: { elsewhere: true } });
    expect([p.open("a"), p.open("b"), p.open("c")]).toEqual([undefined, undefined, "full"]);
    expect(p.open("a")).toBeUndefined();
    p.back("b");
    expect(p.open("c")).toBeUndefined();
    expect(opened).toEqual(["dt-a", "dt-b", "dt-a", "dt-c"]);
    vi.stubGlobal("window", { open: () => null });
    p.back("c");
    expect(p.open("d")).toBe("blocked");
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("puts the app back where Dispatch's worker stored this window", async () => {
  const entries = new Map<string, string>([["/", "ours"]]);
  const cache = {
    match: async (k: string) => (entries.has(k) ? new Response(entries.get(k)) : undefined),
    delete: async (k: string) => entries.delete(k),
    put: async (k: string, r: Response) => void entries.set(k, await r.text()),
  };
  vi.stubGlobal("caches", { keys: async () => ["shell"], open: async () => cache });
  vi.stubGlobal("navigator", { serviceWorker: { controller: {} } });
  let app = () => new Response("the app");
  vi.stubGlobal("fetch", async () => app());
  try {
    const isOurs = (html: string) => html === "ours";
    await restoreShell(isOurs, [0]);
    expect(entries.get("/")).toBe("the app");
    app = () => new Response("bad gateway", { status: 502 });
    await restoreShell(isOurs, [0]);
    expect(entries.get("/")).toBe("the app");
    entries.set("/", "ours");
    await restoreShell(isOurs, [0]);
    expect(entries.has("/")).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe("Link", () => {
  const info = (id: string): SessionInfo => ({
    id, projectId: "p", shell: "bash", shellLabel: "bash", shellKind: "bash", title: "", cwd: "/", cols: 80, rows: 24, status: "running", createdAt: 1,
  });

  /** A server of one's own: each stream is handed to the test, and every request is noted. */
  function rig() {
    const streams: Array<{ body: { attach: unknown }; send(f: Frame): void; end(): void }> = [];
    const calls: Array<[string, Record<string, unknown>]> = [];
    let answer: (path: string) => Response = () => Response.json({ ok: true });
    const problems: string[] = [];
    const link = new Link(
      {
        fetch: async (path, init) => {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          if (path !== "stream") {
            calls.push([path, body]);
            return answer(path);
          }
          let out!: ReadableStreamDefaultController<Uint8Array>;
          const stream = new ReadableStream<Uint8Array>({ start: (c) => void (out = c) });
          init?.signal?.addEventListener("abort", () => {
            try {
              out.error(new Error("aborted"));
            } catch {
              /* over already */
            }
          });
          streams.push({
            body: body as { attach: unknown },
            send: (f) => out.enqueue(new TextEncoder().encode(`${JSON.stringify(f)}\n`)),
            end: () => out.close(),
          });
          return new Response(stream);
        },
      },
      (m) => problems.push(m),
    );
    const seen: string[] = [];
    const viewer: Viewer = {
      snapshot: (d) => void seen.push(`snap:${d}`),
      output: (d) => void seen.push(d),
      resized: (c, r) => void seen.push(`${c}x${r}`),
      bell: () => void seen.push("bell"),
      copied: (d) => void seen.push(`copy:${d}`),
    };
    const hello = (...ids: string[]): Frame => ({
      t: "hello", view: "v1", sessions: ids.map(info), prefs: link.state.get().prefs, host: { shells: [], defaultShell: "" },
    });
    return { link, streams, calls, problems, viewer, seen, hello, answer: (fn: typeof answer) => (answer = fn) };
  }

  it("resumes from its offset after a lost stream, and forgets what is gone", async () => {
    const t = rig();
    t.link.attach("s", t.viewer);
    t.link.open();
    await until("a stream", () => t.streams.length === 1);
    expect(t.streams[0]!.body.attach).toEqual([{ s: "s" }]);
    t.streams[0]!.send(t.hello("s", "other"));
    t.streams[0]!.send({ t: "snap", s: "s", cols: 80, rows: 24, d: "$ ", n: 2 });
    t.streams[0]!.send({ t: "o", s: "s", d: "ls", n: 4 });
    // The same again, and something unwatched.
    t.streams[0]!.send({ t: "o", s: "s", d: "ls", n: 4 });
    t.streams[0]!.send({ t: "act", s: "other" });
    await until("activity", () => t.link.state.get().unread.other === "output");
    expect(t.seen).toEqual(["snap:$ ", "ls"]);
    t.streams[0]!.end();
    await until("another stream", () => t.streams.length === 2);
    expect(t.streams[1]!.body.attach).toEqual([{ s: "s", from: { n: 4, cols: 80, rows: 24 } }]);
    t.streams[1]!.send(t.hello("s"));
    await until("the new list", () => Object.keys(t.link.state.get().sessions).length === 1);
    t.streams[1]!.send({ t: "gone", s: "s" });
    await until("it to go", () => !t.link.state.get().sessions.s);
    t.link.close();
  });

  it("counts a terminal as closed from the start, unless closing it fails", async () => {
    const t = rig();
    t.link.open();
    await until("a stream", () => t.streams.length === 1);
    t.streams[0]!.send(t.hello("a", "b"));
    await until("the list", () => t.link.state.get().ready);
    const ending = () => Object.keys(t.link.state.get().ending);
    const done = t.link.end("a");
    expect(ending()).toEqual(["a"]);
    await done;
    // Done, and still listed until the server says it has gone.
    expect(ending()).toEqual(["a"]);
    t.streams[0]!.send({ t: "gone", s: "a" });
    await until("it to go", () => !t.link.state.get().sessions.a);
    expect(ending()).toEqual([]);
    t.answer(() => Response.json({ error: "no" }, { status: 500 }));
    await t.link.end("b");
    expect(ending()).toEqual([]);
    expect(t.problems).toEqual(["no"]);
    t.link.close();
  });

  it("takes the same preferences again for no change", async () => {
    const t = rig();
    const before = t.link.state.get().prefs;
    t.link.open();
    await until("a stream", () => t.streams.length === 1);
    const hello = t.hello("s") as Extract<Frame, { t: "hello" }>;
    t.streams[0]!.send(hello);
    await until("the list", () => t.link.state.get().ready);
    expect(t.link.state.get().prefs).toBe(before);
    t.streams[0]!.send({ t: "prefs", prefs: { ...before, fontSize: 20 }, host: hello.host });
    await until("the change", () => t.link.state.get().prefs.fontSize === 20);
    t.link.close();
  });

  it("asks for the whole screen when output is missing", async () => {
    const t = rig();
    t.link.attach("s", t.viewer);
    t.link.open();
    await until("a stream", () => t.streams.length === 1);
    t.streams[0]!.send(t.hello("s"));
    t.streams[0]!.send({ t: "snap", s: "s", cols: 80, rows: 24, d: "", n: 10 });
    t.streams[0]!.send({ t: "o", s: "s", d: "xy", n: 20 });
    await until("the request", () => t.calls.length === 1);
    expect(t.calls[0]).toEqual(["views/v1/attach", { s: "s" }]);
    expect(t.seen).toEqual(["snap:"]);
    t.link.close();
  });

  it("takes the new part of output it partly has, and asks once however much follows a hole", async () => {
    const t = rig();
    t.link.attach("s", t.viewer);
    t.link.open();
    await until("a stream", () => t.streams.length === 1);
    const send = (d: string, n: number) => t.streams[0]!.send({ t: "o", s: "s", d, n });
    t.streams[0]!.send(t.hello("s"));
    t.streams[0]!.send({ t: "snap", s: "s", cols: 80, rows: 24, d: "", n: 10 });
    send("abc", 13);
    // An attach from 11 answered after 13 had come.
    send("bcde", 15);
    await until("the output", () => t.seen.length === 3);
    expect(t.seen).toEqual(["snap:", "abc", "de"]);
    expect(t.calls).toEqual([]);
    for (let n = 21; n < 31; n++) send("x", n);
    t.streams[0]!.send({ t: "snap", s: "s", cols: 80, rows: 24, d: "all", n: 30 });
    send("y", 31);
    await until("the screen", () => t.seen.length === 5);
    expect(t.seen.slice(3)).toEqual(["snap:all", "y"]);
    expect(t.calls).toEqual([["views/v1/attach", { s: "s" }]]);
    t.link.close();
  });

  it("types in order, sends a lost request again under the same number, and gives up aloud", async () => {
    const t = rig();
    let down = 1;
    t.answer(() => {
      if (down-- > 0) throw new TypeError("failed to fetch");
      return Response.json({ ok: true });
    });
    t.link.input("s", "a");
    t.link.input("s", "b");
    t.link.input("s", "c");
    await until("the keys", () => t.calls.length === 3);
    expect(t.calls.map(([, b]) => [b.d, b.seq])).toEqual([["a", 1], ["a", 1], ["bc", 2]]);
    vi.useFakeTimers();
    try {
      down = 100;
      t.link.input("s", "d");
      await vi.advanceTimersByTimeAsync(10_000);
      expect(t.problems).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
