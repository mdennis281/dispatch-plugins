/**
 * The page's one connection to the server: the stream it reads, and the
 * requests that type, resize and rename.
 *
 * The stream is a long response rather than a WebSocket because that is what
 * a plugin's route can serve. It is lost and reopened as a matter of course
 * (the server ends it every few minutes, a laptop sleeps), so each session's
 * offset is kept here and the next stream carries on from it.
 */
import { DEFAULT_PREFS, SILENCE_MS } from "../protocol.js";
import type { Attach, Colors, Frame, HostState, Prefs, SessionInfo } from "../protocol.js";
import { createStore } from "./store.js";

export interface Api {
  /** Relative to /api/plugins/terminal/, signed in. */
  fetch(path: string, init?: RequestInit): Promise<Response>;
}

/** Whatever shows a session. A promise from `snapshot` or `output` holds the stream back until it settles. */
export interface Viewer {
  snapshot(data: string, cols: number, rows: number): void | Promise<void>;
  output(data: string): void | Promise<void>;
  resized(cols: number, rows: number): void;
  bell(): void;
  copied(base64: string): void;
}

export interface LinkState {
  status: "connecting" | "live" | "lost";
  /** What the server said, when it answered with a refusal. */
  problem?: string;
  /** False until the first `hello`: no sessions yet is not the same as none. */
  ready: boolean;
  sessions: Record<string, SessionInfo>;
  /** Closed here, and not known to be gone yet. */
  ending: Record<string, true>;
  /** Sessions that printed while nobody here was looking. */
  unread: Record<string, "output" | "bell">;
  prefs: Prefs;
  host: HostState;
}

const PIECE = 64 * 1024;
const RETRY_MS = [250, 500, 1000, 2000, 4000];
const INPUT_TRIES = 6;

/** Not `crypto.randomUUID`: that is missing on a page served over plain http, which is Dispatch on a LAN. */
export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function errorOf(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === "string" ? body.error : `the server answered ${res.status}`;
}

export class Link {
  readonly state = createStore<LinkState>({
    status: "connecting",
    ready: false,
    sessions: {},
    ending: {},
    unread: {},
    prefs: DEFAULT_PREFS,
    host: { shells: [], defaultShell: "" },
  });
  colors: Colors | undefined;

  private readonly viewers = new Map<string, Viewer>();
  private readonly offsets = new Map<string, number>();
  /** The size each screen here was last drawn at. */
  private readonly sizes = new Map<string, { cols: number; rows: number }>();
  private readonly queues = new Map<string, { text: string; sending: boolean }>();
  private readonly page = randomId();
  private seq = 0;
  private wanted = false;
  private looping = false;
  private view: string | undefined;
  /** What the server has us down for on the present stream. */
  private attached = new Set<string>();
  private abort: AbortController | undefined;
  private wake: (() => void) | undefined;

  constructor(
    private readonly api: Api,
    private readonly onProblem: (message: string) => void,
  ) {}

  /* ------------------------------------------------------------- stream */

  open(): void {
    this.wanted = true;
    this.wake?.();
    if (!this.looping) void this.loop();
  }

  close(): void {
    this.wanted = false;
    this.abort?.abort();
    this.wake?.();
  }

  /** Try again now: the network is back, or somebody is looking. */
  nudge = (): void => {
    if (this.state.get().status !== "live") this.wake?.();
  };

  private async loop(): Promise<void> {
    this.looping = true;
    let failures = 0;
    while (this.wanted) {
      let planned = false;
      try {
        planned = await this.stream(() => (failures = 0));
      } catch (err) {
        if (err instanceof Refusal) this.state.set({ problem: err.message });
      }
      this.view = undefined;
      this.attached.clear();
      if (!this.wanted) break;
      if (planned) continue;
      // The first miss is usually a blip, and not worth a banner.
      this.state.set({ status: failures ? "lost" : "connecting" });
      const wait = RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]!;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, wait);
        this.wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      this.wake = undefined;
    }
    this.looping = false;
    // Reopened while the last turn was winding down.
    if (this.wanted) void this.loop();
  }

  /** One stream, start to end. True when the server ended it on purpose. */
  private async stream(onLive: () => void): Promise<boolean> {
    const abort = (this.abort = new AbortController());
    // Laptops sleep and proxies forget: a connection can be gone with nothing to say so.
    let watchdog = setTimeout(() => abort.abort(), SILENCE_MS);
    const attach: Attach[] = [...this.viewers.keys()].map((s) => this.attachment(s));
    this.attached = new Set(attach.map((a) => a.s));
    try {
      const res = await this.api.fetch("stream", { ...post({ attach, colors: this.colors }), signal: abort.signal });
      if (!res.ok || !res.body) throw new Refusal(await errorOf(res));
      const reader = res.body.getReader();
      const utf8 = new TextDecoder();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return false;
        clearTimeout(watchdog);
        watchdog = setTimeout(() => abort.abort(), SILENCE_MS);
        const lines = (rest + utf8.decode(value, { stream: true })).split("\n");
        rest = lines.pop()!;
        for (const line of lines) {
          const frame = JSON.parse(line) as Frame;
          if (frame.t === "again") return true;
          if (frame.t === "hello") onLive();
          // Awaited, so that a page that cannot draw as fast as a program prints stops
          // reading, and the server skips ahead rather than burying it.
          await this.take(frame);
        }
      }
    } finally {
      clearTimeout(watchdog);
      abort.abort();
    }
  }

  /** The object there is, when nothing in it changed: a new one has every terminal drawn afresh. */
  private same(next: Prefs): Prefs {
    const { prefs } = this.state.get();
    const keys = Object.keys({ ...prefs, ...next }) as Array<keyof Prefs>;
    return keys.every((k) => prefs[k] === next[k]) ? prefs : next;
  }

  private take(frame: Frame): void | Promise<void> {
    const { state } = this;
    switch (frame.t) {
      case "hello": {
        this.view = frame.view;
        const sessions = Object.fromEntries(frame.sessions.map((s) => [s.id, s]));
        for (const s of this.offsets.keys()) if (!sessions[s]) this.offsets.delete(s);
        state.set({ status: "live", problem: undefined, ready: true, sessions, prefs: this.same(frame.prefs), host: frame.host });
        // Asked for, or given up, while this stream was being opened.
        for (const s of this.viewers.keys()) if (!this.attached.has(s)) this.tellAttach(s);
        for (const s of this.attached) if (!this.viewers.has(s)) this.tellDetach(s);
        return;
      }
      case "prefs":
        return state.set({ prefs: this.same(frame.prefs), host: frame.host });
      case "info":
        return state.set((st) => ({ sessions: { ...st.sessions, [frame.session.id]: frame.session } }));
      case "gone":
        this.offsets.delete(frame.s);
        this.queues.delete(frame.s);
        return state.set((st) => ({ sessions: without(st.sessions, frame.s), ending: without(st.ending, frame.s), unread: without(st.unread, frame.s) }));
      case "act":
        if (this.viewers.has(frame.s)) return;
        return state.set((st) => ({
          unread: { ...st.unread, [frame.s]: frame.bell ? "bell" : (st.unread[frame.s] ?? "output") },
        }));
      case "bell":
        return this.viewers.get(frame.s)?.bell();
      case "copy":
        return this.viewers.get(frame.s)?.copied(frame.d);
      case "snap":
        if (!this.viewers.has(frame.s)) return;
        this.offsets.set(frame.s, frame.n);
        this.sizes.set(frame.s, { cols: frame.cols, rows: frame.rows });
        return this.viewers.get(frame.s)?.snapshot(frame.d, frame.cols, frame.rows);
      case "o": {
        const viewer = this.viewers.get(frame.s);
        const at = this.offsets.get(frame.s);
        // No offset: the whole screen has been asked for and is on its way, with this in it.
        if (!viewer || at === undefined || frame.n <= at) return;
        const start = frame.n - frame.d.length;
        // A hole. The whole screen again puts it right.
        if (at < start) {
          this.offsets.delete(frame.s);
          return this.tellAttach(frame.s);
        }
        this.offsets.set(frame.s, frame.n);
        // Attaching again resumes from what was here then, and more may have come since.
        return viewer.output(frame.d.slice(at - start));
      }
      case "size":
        // Left just now: its screen did not change, so neither may what we say of it.
        if (!this.viewers.has(frame.s)) return;
        this.sizes.set(frame.s, { cols: frame.cols, rows: frame.rows });
        return this.viewers.get(frame.s)?.resized(frame.cols, frame.rows);
      case "hb":
      case "again":
        return;
    }
  }

  /* ------------------------------------------------------------ viewers */

  private attachment(s: string): Attach {
    const n = this.offsets.get(s);
    const size = this.sizes.get(s);
    return { s, ...(n !== undefined && size ? { from: { n, ...size } } : {}) };
  }

  /** Returns the way to stop. The screen may be kept: attaching again resumes from where it stopped. */
  attach(s: string, viewer: Viewer): () => void {
    this.viewers.set(s, viewer);
    this.state.set((st) => (st.unread[s] ? { unread: without(st.unread, s) } : {}));
    this.tellAttach(s);
    return () => {
      if (this.viewers.get(s) !== viewer) return;
      this.viewers.delete(s);
      this.tellDetach(s);
    };
  }

  /** The viewer's screen is gone, so there is nothing to resume. */
  forget(s: string): void {
    this.offsets.delete(s);
  }

  private tellAttach(s: string): void {
    if (!this.view) return;
    this.attached.add(s);
    this.tell(`views/${this.view}/attach`, this.attachment(s));
  }

  private tellDetach(s: string): void {
    if (!this.view) return;
    this.attached.delete(s);
    this.tell(`views/${this.view}/detach`, { s });
  }

  /**
   * One after the other. Leaving a terminal and coming straight back is a detach
   * and an attach, and the other way round they leave it silent. One that fails
   * needs nothing more: the stream it was for has gone too.
   */
  private telling: Promise<unknown> = Promise.resolve();
  private tell(path: string, body: unknown): void {
    this.telling = this.telling.then(() => this.api.fetch(path, post(body))).catch(() => {});
  }

  /* ----------------------------------------------------------- requests */

  /** One request at a time per session, so that keys arrive in the order they were pressed. */
  input(s: string, text: string): void {
    const q = this.queues.get(s) ?? { text: "", sending: false };
    this.queues.set(s, q);
    q.text += text;
    if (!q.sending) void this.send(s, q);
  }

  private async send(s: string, q: { text: string; sending: boolean }): Promise<void> {
    q.sending = true;
    while (q.text) {
      const d = cut(q.text, PIECE);
      q.text = q.text.slice(d.length);
      const body = post({ d, page: this.page, seq: ++this.seq });
      let sent = false;
      for (let i = 0; i < INPUT_TRIES && !sent; i++) {
        if (i) await new Promise((r) => setTimeout(r, 250 * i));
        try {
          const res = await this.api.fetch(`sessions/${s}/input`, body);
          // Any answer but "try later" is one: the terminal has closed, say.
          sent = res.ok || (res.status !== 503 && res.status < 500);
        } catch {
          /* no answer. The number on it makes sending it again safe. */
        }
      }
      if (!sent) {
        q.text = "";
        this.onProblem("Dispatch is not answering, so what you typed was not sent.");
      }
    }
    q.sending = false;
  }

  async create(req: { project: string; shell?: string; cwd?: string; cols: number; rows: number }): Promise<SessionInfo> {
    const res = await this.api.fetch("sessions", post(req));
    if (!res.ok) throw new Error(await errorOf(res));
    const session = (await res.json()) as SessionInfo;
    this.state.set((st) => ({ sessions: { ...st.sessions, [session.id]: st.sessions[session.id] ?? session } }));
    return session;
  }

  resize(s: string, cols: number, rows: number): void {
    void this.ask(`sessions/${s}/resize`, { cols, rows }, true);
  }
  rename(s: string, name: string): void {
    void this.ask(`sessions/${s}/rename`, { name });
  }
  clear(s: string): void {
    void this.ask(`sessions/${s}/clear`, {});
  }
  restart(s: string): void {
    void this.ask(`sessions/${s}/restart`, {});
  }
  async end(s: string): Promise<void> {
    this.state.set((st) => ({ ending: { ...st.ending, [s]: true } }));
    if (!(await this.ask(`sessions/${s}/close`, {}))) this.state.set((st) => ({ ending: without(st.ending, s) }));
  }
  setPrefs(patch: Partial<Prefs>): void {
    this.state.set((st) => ({ prefs: { ...st.prefs, ...patch } }));
    void this.ask("prefs", patch);
  }
  setColors(colors: Colors): void {
    this.colors = colors;
    if (this.view) void this.ask("colors", colors, true);
  }

  /** Resolves to whether it was done. */
  private async ask(path: string, body: unknown, quiet = false): Promise<boolean> {
    try {
      const res = await this.api.fetch(path, post(body));
      if (!res.ok && !quiet) this.onProblem(await errorOf(res));
      return res.ok;
    } catch {
      if (!quiet) this.onProblem("Dispatch is not answering.");
      return false;
    }
  }
}

class Refusal extends Error {}

function post(body: unknown): RequestInit {
  return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

function without<T>(map: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _, ...rest } = map;
  return rest;
}

/** The first `max` characters, never half of a pair. */
export function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const last = text.charCodeAt(max - 1);
  return text.slice(0, last >= 0xd800 && last <= 0xdbff ? max - 1 : max);
}
