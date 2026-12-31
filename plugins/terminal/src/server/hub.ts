/**
 * The sessions, and the views watching them.
 *
 * A VIEW is one browser page: one long response of JSON lines, carrying every
 * session that page has on screen. One for all of them, because a browser
 * opens six connections to a server at most, and a stream per terminal would
 * have hung the whole app at the sixth.
 *
 * A view holds a cursor into each session's log rather than a queue of its
 * own. When a page reads slower than a program prints, nothing piles up: it
 * stops being written to, and once it has caught up it is sent what it missed,
 * or the screen as it is by then if that is too much.
 */
import { randomUUID } from "node:crypto";
import type { Attach, Colors, Frame, HostState, Prefs, SessionInfo } from "../protocol.js";
import { SILENCE_MS } from "../protocol.js";
import type { Session, SessionEvents } from "./session.js";

/** What the hub needs of an HTTP response. */
export interface Sink {
  write(chunk: string): void;
  readonly writableLength: number;
  onDrain(fn: () => void): void;
  end(): void;
}

/** Unread bytes past which a view is left to catch up. */
const BACKLOG = 1024 * 1024;
/** Output is gathered this long when it is coming fast. A lone keystroke's echo is sent at once. */
const GATHER_MS = 5;
/** At most one "something happened" a second per session that is not on screen, and one bell per session. */
const ACTIVITY_MS = 1000;
/**
 * A stream is ended after this and the page opens another, picking up where it
 * left off. Opening one is what passes Dispatch's sign-in check; a stream that
 * never ended would outlive the session of somebody who has been signed out.
 */
const STREAM_MS = 5 * 60 * 1000;

class View {
  readonly id = randomUUID();
  /** Per attached session, how far it has been sent. -1: it needs a snapshot. */
  private readonly cursors = new Map<string, number>();
  private readonly snapping = new Set<string>();
  private readonly told = new Map<string, number>();
  private readonly rang = new Map<string, number>();
  private closed = false;

  constructor(
    private readonly sink: Sink,
    private readonly find: (id: string) => Session | undefined,
  ) {
    sink.onDrain(() => {
      for (const id of this.cursors.keys()) this.pump(id);
    });
  }

  send(frame: Frame): void {
    if (!this.closed) this.sink.write(`${JSON.stringify(frame)}\n`);
  }

  attach({ s, from }: Attach): void {
    const session = this.find(s);
    const info = session?.info;
    // Resized while the page was away, it was never told, and what it missed was laid out
    // for a size it does not have. Cleared while it was away, it has what is gone here.
    const fits = from && session && info && from.cols === info.cols && from.rows === info.rows && from.n >= session.clearedAt;
    this.cursors.set(s, fits ? from.n : -1);
    this.pump(s);
  }

  detach(s: string): void {
    this.cursors.delete(s);
    // The last one was a flash on screen. The next is to be marked on the tab, however soon.
    this.rang.delete(s);
  }

  private get behind(): boolean {
    return this.sink.writableLength > BACKLOG;
  }

  pump(s: string): void {
    const session = this.find(s);
    const cursor = this.cursors.get(s);
    if (this.closed || !session || cursor === undefined || this.snapping.has(s) || this.behind) return;
    const data = session.log.since(cursor);
    if (data === undefined) return void this.snapshot(session);
    if (!data) return;
    this.cursors.set(s, session.log.end);
    this.send({ t: "o", s, d: data, n: session.log.end });
  }

  private async snapshot(session: Session): Promise<void> {
    const s = session.info.id;
    this.snapping.add(s);
    const { data, offset, cols, rows } = await session.snapshot();
    this.snapping.delete(s);
    if (!this.cursors.has(s)) return;
    if (offset < session.clearedAt) {
      // Cleared while it was being taken.
      this.cursors.set(s, -1);
      return this.pump(s);
    }
    this.cursors.set(s, offset);
    this.send({ t: "snap", s, cols, rows, d: data, n: offset });
    // Resized while it was being taken; `resized` left that to us.
    if (cols !== session.info.cols || rows !== session.info.rows) this.resized(session);
    this.pump(s);
  }

  resized(session: Session): void {
    const { id: s, cols, rows } = session.info;
    if (!this.cursors.has(s) || this.snapping.has(s)) return;
    // What was printed before belongs before it.
    this.pump(s);
    if (this.behind) this.cursors.set(s, -1);
    else this.send({ t: "size", s, cols, rows });
  }

  /** Forces the next output to come as a whole screen. */
  invalidate(s: string): void {
    if (this.cursors.has(s)) this.attach({ s });
  }

  output(session: Session): void {
    const { id: s } = session.info;
    if (this.cursors.has(s)) return this.pump(s);
    const now = Date.now();
    if (now - (this.told.get(s) ?? 0) < ACTIVITY_MS) return;
    this.told.set(s, now);
    this.send({ t: "act", s });
  }

  bell(s: string): void {
    const shown = this.cursors.has(s);
    // A flash that comes late says nothing. A mark on the tab still does.
    if (shown && this.behind) return;
    const now = Date.now();
    if (now - (this.rang.get(s) ?? 0) < ACTIVITY_MS) return;
    this.rang.set(s, now);
    this.send(shown ? { t: "bell", s } : { t: "act", s, bell: true });
  }

  copy(s: string, base64: string): void {
    if (this.cursors.has(s) && !this.behind) this.send({ t: "copy", s, d: base64 });
  }

  gone(s: string): void {
    this.cursors.delete(s);
    this.told.delete(s);
    this.rang.delete(s);
    this.send({ t: "gone", s });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.sink.end();
  }
}

export interface HubOptions {
  prefs(): Prefs;
  host(): Promise<HostState>;
  /** A session came, went, or stopped running: for the count in the sidebar, which has no stream. */
  changed(): void;
}

export class Hub implements SessionEvents {
  private readonly sessions = new Map<string, Session>();
  private readonly views = new Map<string, { view: View; stop(): void }>();
  private readonly gathering = new Map<string, NodeJS.Timeout>();
  private readonly flushedAt = new Map<string, number>();
  private readonly counted = new Map<string, SessionInfo["status"]>();
  colors: Colors | undefined;

  constructor(private readonly opts: HubOptions) {}

  get size(): number {
    return this.sessions.size;
  }

  find = (id: string): Session | undefined => this.sessions.get(id);

  list(): SessionInfo[] {
    return [...this.sessions.values()].map((s) => s.info);
  }

  add(session: Session): void {
    this.sessions.set(session.info.id, session);
    this.info(session);
  }

  /** Resolves once the view has its first frame. Call the returned function when the page has gone. */
  async open(sink: Sink, attach: Attach[]): Promise<() => void> {
    const host = await this.opts.host();
    const view = new View(sink, this.find);
    const beat = setInterval(() => view.send({ t: "hb" }), SILENCE_MS / 3);
    const age = setTimeout(() => {
      view.send({ t: "again" });
      stop();
    }, STREAM_MS);
    const stop = () => {
      clearInterval(beat);
      clearTimeout(age);
      this.views.delete(view.id);
      view.close();
    };
    this.views.set(view.id, { view, stop });
    view.send({ t: "hello", view: view.id, sessions: this.list(), prefs: this.opts.prefs(), host });
    for (const a of attach) if (this.sessions.has(a.s)) view.attach(a);
    return stop;
  }

  view(id: string): View | undefined {
    return this.views.get(id)?.view;
  }

  private each(fn: (view: View) => void): void {
    for (const { view } of this.views.values()) fn(view);
  }

  async prefsChanged(): Promise<void> {
    const host = await this.opts.host();
    this.each((v) => v.send({ t: "prefs", prefs: this.opts.prefs(), host }));
  }

  output(session: Session): void {
    const { id } = session.info;
    if (this.gathering.has(id)) return;
    const wait = Math.max(0, (this.flushedAt.get(id) ?? 0) + GATHER_MS - Date.now());
    this.gathering.set(
      id,
      setTimeout(() => {
        this.gathering.delete(id);
        this.flushedAt.set(id, Date.now());
        this.each((v) => v.output(session));
      }, wait),
    );
  }

  resized(session: Session): void {
    this.each((v) => v.resized(session));
  }

  info(session: Session): void {
    // Before it is added there is nobody to tell: the shell can fail in its constructor.
    const { id, status } = session.info;
    if (!this.sessions.has(id)) return;
    this.each((v) => v.send({ t: "info", session: session.info }));
    if (this.counted.get(id) === status) return;
    this.counted.set(id, status);
    this.opts.changed();
  }

  bell(session: Session): void {
    this.each((v) => v.bell(session.info.id));
  }

  copy(session: Session, base64: string): void {
    this.each((v) => v.copy(session.info.id, base64));
  }

  gone(session: Session): void {
    const { id } = session.info;
    clearTimeout(this.gathering.get(id));
    this.gathering.delete(id);
    this.flushedAt.delete(id);
    this.counted.delete(id);
    if (!this.sessions.delete(id)) return;
    this.each((v) => v.gone(id));
    this.opts.changed();
  }

  clear(session: Session): void {
    session.clear();
    this.each((v) => v.invalidate(session.info.id));
  }

  dispose(): void {
    for (const s of [...this.sessions.values()]) s.close();
    for (const { stop } of [...this.views.values()]) stop();
  }
}
