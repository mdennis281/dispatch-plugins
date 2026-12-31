/**
 * One terminal: a shell on a PTY, and a copy of its screen.
 *
 * THE SCREEN IS KEPT HERE, in a headless xterm, for two reasons.
 *
 * A view that arrives late (a reload, a pop-out, a phone) needs the screen as
 * it is. Replaying the raw output instead only works until the start of it is
 * dropped: vim's switch to the alternate screen scrolls out of the log and the
 * replay draws vim over the scrollback.
 *
 * And programs ask the terminal questions (which kind are you, where is the
 * cursor) and read the answer as input. With the browser answering, two views
 * of one session answered twice, none answered never, and a replay asked
 * everything again and typed the answers at the prompt. So this terminal
 * answers, once, and the views stay silent (client/term-view.ts).
 */
import { SerializeAddon } from "@xterm/addon-serialize";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { Terminal } from "@xterm/headless";
import type { Colors, SessionInfo } from "../protocol.js";
import { OutputLog } from "./log.js";
import { release, type Pty, type PtyModule } from "./native.js";
import type { Shell } from "./shells.js";

/** Characters kept for views that reconnect. */
const LOG_CHARS = 512 * 1024;
/**
 * Unparsed output at which the shell is made to wait, and at which it goes on.
 * xterm throws its input away past 50 MB, which `yes` reaches in seconds.
 */
const PAUSE_AT = 1024 * 1024;
const RESUME_AT = 256 * 1024;
/** A sequence longer than this is not carried over in a snapshot. */
const PARTIAL_CHARS = 64 * 1024;
/** A shell that ends sooner than this never worked, so its last words stay on screen whatever its code. */
const TOO_SOON_MS = 1500;
/** After a hang-up, how long a shell on macOS or Linux gets before it is killed. */
const KILL_GRACE_MS = 2000;
/** A program can set its title with every line it prints. The pages are told this often at most. */
const INFO_MS = 100;
/** Windows opens no longer path. */
const CWD_CHARS = 32 * 1024;

export interface SessionEvents {
  output(s: Session): void;
  /** The PTY changed size; what it prints from now on is for the new one. */
  resized(s: Session): void;
  info(s: Session): void;
  bell(s: Session): void;
  /** A program put `base64` on the clipboard. */
  copy(s: Session, base64: string): void;
  /** Over, with nothing left to show. */
  gone(s: Session): void;
}

export interface SessionOptions {
  id: string;
  projectId: string;
  shell: Shell;
  cwd: string;
  cols: number;
  rows: number;
  scrollback: number;
  /** On Windows. ConPTY rewraps lines on a resize only from a certain build, and the screen has to do as it does. */
  windowsBuild?: number;
  env: Record<string, string>;
  pty: PtyModule;
  colors(): Colors | undefined;
  events: SessionEvents;
}

export interface Snapshot {
  data: string;
  offset: number;
  cols: number;
  rows: number;
}

export class Session {
  readonly info: SessionInfo;
  readonly log = new OutputLog(LOG_CHARS);
  private readonly screen: Terminal;
  private readonly serializer = new SerializeAddon();
  private pty: Pty | undefined;
  private unparsed = 0;
  /** An escape sequence of which only the start has been printed so far. */
  private partial = "";
  /** A screen as of an offset before this is not to be built on: it was cleared since. */
  clearedAt = 0;
  private paused = false;
  private startedAt = 0;
  private closed = false;
  private finished = false;
  private telling: NodeJS.Timeout | undefined;
  /** The last input taken from each page, so that one sent again is not typed again. */
  private readonly seen = new Map<string, number>();

  constructor(private readonly opts: SessionOptions) {
    const { id, projectId, shell, cwd, cols, rows } = opts;
    this.info = {
      id,
      projectId,
      shell: shell.id,
      shellLabel: shell.label,
      shellKind: shell.kind,
      title: "",
      cwd,
      cols,
      rows,
      status: "running",
      createdAt: Date.now(),
    };
    this.screen = new Terminal({
      cols,
      rows,
      scrollback: opts.scrollback,
      allowProposedApi: true,
      ...(opts.windowsBuild ? { windowsPty: { backend: "conpty", buildNumber: opts.windowsBuild } } : {}),
    });
    // The addons are typed for the browser's Terminal; what they use, both have.
    this.screen.loadAddon(this.serializer as never);
    this.screen.loadAddon(new Unicode11Addon() as never);
    this.screen.unicode.activeVersion = "11";
    this.screen.onData((answer) => this.pty?.write(answer));
    this.screen.onBell(() => opts.events.bell(this));
    this.screen.onTitleChange((title) => this.setTitle(title));
    for (const [osc, key] of [[10, "fg"], [11, "bg"], [12, "cursor"]] as const) {
      this.screen.parser.registerOscHandler(osc, (data) => {
        const color = data === "?" ? rgbReply(opts.colors()?.[key]) : undefined;
        if (color) this.pty?.write(`\x1b]${osc};${color}\x1b\\`);
        return data === "?";
      });
    }
    // Here and not on the page, where output that is sent again would copy again, over what was copied since.
    // Reading the clipboard back is refused.
    this.screen.parser.registerOscHandler(52, (data) => {
      const base64 = data.slice(data.indexOf(";") + 1);
      if (base64 !== "?") opts.events.copy(this, base64);
      return true;
    });
    // Where the shell is, from the shells that say: OSC 7 (a file: URL), OSC 9;9 (a Windows path).
    this.screen.parser.registerOscHandler(7, (data) => this.setCwd(cwdFromUrl(data)));
    this.screen.parser.registerOscHandler(9, (data) => this.setCwd(/^9;"?([^"]+)"?$/.exec(data)?.[1]));
    this.start();
  }

  private start(): void {
    const { shell, pty, env, cwd } = this.opts;
    this.startedAt = Date.now();
    this.info.status = "running";
    delete this.info.exitCode;
    delete this.info.error;
    let child: Pty;
    try {
      child = pty.spawn(shell.file, shell.args, { name: env.TERM, cols: this.info.cols, rows: this.info.rows, cwd, env });
    } catch (err) {
      this.info.status = "exited";
      this.info.error = err instanceof Error ? err.message : String(err);
      return;
    }
    this.pty = child;
    this.paused = false;
    child.onData((data) => {
      // A closed one goes on printing until it is dead, and its screen has gone.
      if (this.pty === child && !this.finished) this.feed(data);
    });
    child.onExit((e) => {
      // Killed by a signal, node-pty says 0 and the signal. As a shell would put it:
      const exitCode = e.signal ? 128 + e.signal : e.exitCode;
      release(child, this.closed);
      if (this.pty !== child) return;
      this.pty = undefined;
      this.info.status = "exited";
      this.info.exitCode = exitCode;
      if (this.closed || (exitCode === 0 && Date.now() - this.startedAt > TOO_SOON_MS)) this.finish();
      else this.opts.events.info(this);
    });
    // Windows reports a shell that could not be started here, after the fact. node-pty passes
    // on only an exit, before this, so the pages have been told of one without a reason.
    (child as { _agent?: { onError?(fn: (err: Error) => void): void } })._agent?.onError?.((err) => {
      if (this.finished || (this.pty && this.pty !== child)) return;
      this.info.error = err.message;
      this.opts.events.info(this);
    });
    (child as { on?: (event: "error", fn: (err: NodeJS.ErrnoException) => void) => void }).on?.("error", (err) => {
      // EIO is how a PTY on Linux ends once its shell has, and EAGAIN is nothing yet to read. node-pty passes over both.
      if (err.code !== "EIO" && err.code !== "EAGAIN") this.info.error = err.message;
    });
  }

  private feed(data: string): void {
    this.log.push(data);
    this.unparsed += data.length;
    if (!this.paused && this.unparsed > PAUSE_AT) {
      this.paused = true;
      this.pty?.pause();
    }
    this.screen.write(data, () => {
      this.unparsed -= data.length;
      this.follow(data);
      if (this.paused && this.unparsed < RESUME_AT) {
        this.paused = false;
        this.pty?.resume();
      }
    });
    this.opts.events.output(this);
  }

  /** Keeps `partial` up to date, once `data` has been parsed. */
  private follow(data: string): void {
    if (coreOf(this.screen)._inputHandler._parser.currentState === GROUND) return void (this.partial = "");
    const start = lastStart(data);
    if (start >= 0) this.partial = data.slice(start);
    else if (this.partial) this.partial += data;
    // A string nobody ended takes in everything after it. Once given up it stays so until another starts.
    if (this.partial.length > PARTIAL_CHARS) this.partial = "";
  }

  /** The screen as of now: what was printed up to here, and nothing after. */
  snapshot(): Promise<Snapshot> {
    const offset = this.log.end;
    return new Promise((resolve) =>
      // An empty write is called back in turn, once everything before it is on the screen.
      this.screen.write("", () =>
        resolve({
          data: serialized(this.screen, this.serializer) + unserialized(this.screen) + this.partial,
          offset,
          cols: this.screen.cols,
          rows: this.screen.rows,
        }),
      ),
    );
  }

  /** `seq` rises with each send from one `page`. A send that was answered but never heard is made again. */
  input(data: string, page: string, seq: number): void {
    if (seq <= (this.seen.get(page) ?? 0)) return;
    this.seen.delete(page);
    this.seen.set(page, seq);
    if (this.seen.size > 64) this.seen.delete(this.seen.keys().next().value!);
    this.pty?.write(data);
  }

  resize(cols: number, rows: number): void {
    if (cols === this.info.cols && rows === this.info.rows) return;
    this.info.cols = cols;
    this.info.rows = rows;
    try {
      this.pty?.resize(cols, rows);
    } catch {
      /* it has just exited, and its exit is on the way */
    }
    // In turn, like the snapshot: what is still unparsed was printed for the old size.
    this.screen.write("", () => this.screen.resize(cols, rows));
    this.opts.events.resized(this);
  }

  rename(name: string): void {
    if (name) this.info.name = name;
    else delete this.info.name;
    this.opts.events.info(this);
  }

  /** Forget the scrollback and all but the prompt's line, here as in every view. */
  clear(): void {
    this.screen.write("", () => this.screen.clear());
    // One character that shows nothing, so that a page that had everything until now is behind as well.
    this.log.push("\0");
    this.clearedAt = this.log.end;
    // ConPTY keeps a screen of its own and would draw the old one again at the next resize.
    if (process.platform === "win32") this.pty?.clear();
  }

  restart(): void {
    if (this.info.status !== "exited" || this.closed) return;
    // Whatever died may have left the alternate screen, the mouse or a hidden cursor on.
    this.feed("\x1b[?1049l\x1b[?1000;1002;1003;1006;2004l\x1b[?25h\x1b[!p\x1b[0m\r\n");
    this.start();
    this.opts.events.info(this);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    const child = this.pty;
    if (!child) return this.finish();
    try {
      child.kill();
    } catch {
      /* already gone */
    }
    if (process.platform !== "win32") {
      setTimeout(() => {
        try {
          if (this.pty === child) child.kill("SIGKILL");
        } catch {
          /* already gone */
        }
      }, KILL_GRACE_MS).unref();
    }
    // Not waited for: a shell that will not die must not keep its tab.
    this.finish();
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    clearTimeout(this.telling);
    this.opts.events.gone(this);
    this.screen.dispose();
  }

  private setTitle(title: string): void {
    const next = title.slice(0, 200);
    if (next === this.info.title) return;
    this.info.title = next;
    this.tellSoon();
  }

  private setCwd(cwd: string | undefined): boolean {
    // Anything that is printed can say this, a file from somewhere else too, and a split starts
    // there. So not on another machine (`\\host\share`): Windows signs in to it as soon as it looks.
    if (!cwd || /^[\\/]{2}/.test(cwd) || cwd.length > CWD_CHARS) return true;
    // A path inside a WSL distribution is not one Windows can start a shell in.
    if (this.info.shellKind !== "linux" && cwd !== this.info.cwd) {
      this.info.cwd = cwd;
      this.tellSoon();
    }
    return true;
  }

  private tellSoon(): void {
    this.telling ??= setTimeout(() => {
      this.telling = undefined;
      this.opts.events.info(this);
    }, INFO_MS);
  }
}

/** Where xterm keeps what its public API does not tell. The serializer reads `_core` too, and the versions are pinned. */
interface Core {
  coreService: { isCursorHidden: boolean; decPrivateModes: { cursorStyle?: "block" | "underline" | "bar"; cursorBlink?: boolean } };
  coreMouseService: { activeEncoding: string };
  buffer: { scrollTop: number; scrollBottom: number };
  buffers: Record<"normal" | "alt", { lines: { length: number; get(i: number): { length: number } } }>;
  _inputHandler: { _parser: { currentState: number } };
}
const coreOf = (screen: Terminal) => (screen as unknown as { _core: Core })._core;

/** The parser's state between sequences. */
const GROUND = 0;

/** Where the last sequence in it starts, with ESC or a one-character form, or -1. Each of them ends the one before. */
function lastStart(data: string): number {
  let i = data.length - 1;
  while (i >= 0 && !"\x1b\x90\x98\x9b\x9d\x9e\x9f".includes(data[i]!)) i--;
  return i;
}

/**
 * Lines that a narrower screen does not rewrap (the alternate screen's, and all of them on an older
 * Windows) keep what is past its edge. The serializer would write that too, and the page wrap it.
 */
function serialized(screen: Terminal, serializer: SerializeAddon): string {
  const { normal, alt } = coreOf(screen).buffers;
  const cut: Array<[line: { length: number }, length: number]> = [];
  for (const { lines } of [normal, alt]) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines.get(i);
      if (line.length <= screen.cols) continue;
      cut.push([line, line.length]);
      line.length = screen.cols;
    }
  }
  try {
    return serializer.serialize();
  } finally {
    for (const [line, length] of cut) line.length = length;
  }
}

/** The state a program relies on that the serializer leaves out. To be written after what it made. */
function unserialized(screen: Terminal): string {
  const { coreService, coreMouseService, buffer } = coreOf(screen);
  const { cursorStyle, cursorBlink } = coreService.decPrivateModes;
  const encoding = { SGR: 1006, SGR_PIXELS: 1016 }[coreMouseService.activeEncoding];
  let data = encoding ? `\x1b[?${encoding}h` : "";
  if (cursorStyle) data += `\x1b[${{ block: 1, underline: 3, bar: 5 }[cursorStyle] + (cursorBlink ? 0 : 1)} q`;
  // Said either way: a page's terminal keeps its cursor hidden through a reset.
  data += coreService.isCursorHidden ? "\x1b[?25l" : "\x1b[?25h";
  const { originMode } = screen.modes;
  const { scrollTop: top, scrollBottom: bottom } = buffer;
  const region = top > 0 || bottom < screen.rows - 1;
  if (region) data += `\x1b[${top + 1};${bottom + 1}r`;
  // Setting the region sends the cursor home, and so does origin mode, which also counts from the region's top.
  if (region || originMode) {
    const { cursorX, cursorY } = screen.buffer.active;
    data += `\x1b[${cursorY + 1 - (originMode ? top : 0)};${cursorX + 1}H`;
  }
  return data;
}

/** `file://host/C:/x%20y` → `C:/x y`. */
export function cwdFromUrl(url: string, platform = process.platform): string | undefined {
  try {
    const u = new URL(url);
    if (u.protocol !== "file:") return undefined;
    const path = decodeURIComponent(u.pathname);
    if (platform !== "win32") return path;
    // Git Bash says /c/Users; both mean the same directory.
    return path.replace(/^\/([a-z]):?(?=\/|$)/i, (_, drive: string) => `${drive.toUpperCase()}:`);
  } catch {
    return undefined;
  }
}

/** `#rrggbb` as the terminal answers it. */
export function rgbReply(hex: string | undefined): string | undefined {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  return m ? `rgb:${m[1]}${m[1]}/${m[2]}${m[2]}/${m[3]}${m[3]}` : undefined;
}
