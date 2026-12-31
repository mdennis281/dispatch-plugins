/**
 * One session on screen: an xterm in an element of its own.
 *
 * It outlives the page that shows it. Leaving the page and coming back moves
 * the element rather than drawing the scrollback again, so the reading
 * position and a selection are where they were.
 */
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon, type ISearchOptions } from "@xterm/addon-search";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { WebglAddon } from "@xterm/addon-webgl";
import { Terminal } from "@xterm/xterm";
import type { HostState, Prefs } from "../protocol.js";
import { copyText, readClipboard, safePaste } from "./clipboard.js";
import { commandFor, isMac, letterOf, type Command } from "./keys.js";
import type { Link, Viewer } from "./link.js";
import { resetInTurn, resizeInTurn } from "./redraw.js";
import { isLight, schemeFor } from "./schemes.js";
import { createStore } from "./store.js";

/** A page that is this far behind stops reading until it has caught up. */
const BEHIND = 256 * 1024;
const FIT_MS = 60;
const FONT = '"JetBrains Mono", "Cascadia Code", "Cascadia Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';

export interface Hooks {
  command(c: Command): void;
  menu(at: { x: number; y: number }): void;
  /** Resolves to whether to go ahead. */
  confirmPaste(text: string): Promise<boolean>;
  toast(message: string): void;
  focused(): void;
}

export class TermView implements Viewer {
  readonly el = document.createElement("div");
  readonly term: Terminal;
  /** For the search bar: which match of how many. */
  readonly found = createStore({ index: -1, count: 0 });
  /** What the on-screen keys hold down for the next key. */
  readonly sticky = createStore({ ctrl: false, alt: false });
  /** Shown over the terminal for a moment: its new size, or a bell. */
  readonly flash = createStore<{ size: string; bell: number }>({ size: "", bell: 0 });

  private readonly fitter = new FitAddon();
  private readonly search = new SearchAddon();
  private webgl: WebglAddon | undefined;
  private box: HTMLElement | undefined;
  private observer: ResizeObserver | undefined;
  private fitTimer: ReturnType<typeof setTimeout> | undefined;
  private sizeTimer: ReturnType<typeof setTimeout> | undefined;
  private detach: (() => void) | undefined;
  private unwritten = 0;
  private waiting: (() => void) | undefined;
  /** On the page since a moment ago, and not told yet what size the terminal is. */
  private arriving = false;
  /** The first screen after opening is not news. */
  private settled = false;
  /** The search bar is open, and marks its match by selecting it. */
  private finding = false;
  /** A mouse button is down in it: what is selected now, a person selects. */
  private pointing = false;
  private prefs: Prefs;
  hooks: Hooks | undefined;

  constructor(
    readonly id: string,
    private readonly link: Link,
  ) {
    const { prefs, host } = link.state.get();
    this.prefs = prefs;
    this.el.className = "dt-xterm";
    this.term = new Terminal({
      allowProposedApi: true,
      scrollback: prefs.scrollback,
      lineHeight: 1.2,
      macOptionClickForcesSelection: true,
      ...windows(host),
      // OSC 8 links. Without this xterm asks with the browser's own confirm() box.
      linkHandler: { activate: (e, uri) => this.follow(e, uri), allowNonHttpProtocols: false },
    });
    this.apply(prefs);
    this.term.loadAddon(this.fitter);
    this.term.loadAddon(this.search);
    this.term.loadAddon(new Unicode11Addon());
    this.term.unicode.activeVersion = "11";
    this.term.loadAddon(new WebLinksAddon((e, uri) => this.follow(e, uri)));
    this.search.onDidChangeResults(({ resultIndex, resultCount }) => this.found.set({ index: resultIndex, count: resultCount }));
    this.leaveAnswersToServer();
    this.term.onData((data) => this.type(data));
    this.term.onBinary((data) => this.type(data));
    this.term.attachCustomKeyEventHandler((e) => this.key(e));
    this.term.onSelectionChange(() => {
      if (this.finding && !this.pointing) return;
      if (this.prefs.copyOnSelect && this.term.hasSelection()) void copyText(this.term.getSelection());
    });
    this.el.addEventListener("mousedown", () => {
      // In use here again, perhaps after another page, and it may have had the focus all along.
      this.fit();
      this.pointing = true;
      // xterm says what was selected when the button comes up, wherever that is. After that:
      document.addEventListener("mouseup", () => setTimeout(() => (this.pointing = false)), { capture: true, once: true });
    }, true);
    // Capture: xterm has its own listener on the textarea inside, which would paste unasked.
    this.el.addEventListener("paste", (e) => this.pasted(e), true);
    this.el.addEventListener("contextmenu", (e) => this.rightClick(e), true);
    this.el.addEventListener("focusin", () => {
      this.hooks?.focused();
      this.fit();
    });
  }

  /** See server/session.ts: the server's copy of the screen answers a program's questions, and only it. */
  private leaveAnswersToServer(): void {
    const { parser } = this.term;
    const yes = () => true;
    const isQuestion = (data: string) => data.split(";").includes("?");
    parser.registerCsiHandler({ final: "c" }, yes);
    parser.registerCsiHandler({ prefix: ">", final: "c" }, yes);
    parser.registerCsiHandler({ prefix: "=", final: "c" }, yes);
    parser.registerCsiHandler({ prefix: ">", final: "q" }, yes);
    parser.registerCsiHandler({ final: "n" }, yes);
    parser.registerCsiHandler({ prefix: "?", final: "n" }, yes);
    parser.registerCsiHandler({ intermediates: "$", final: "p" }, yes);
    parser.registerCsiHandler({ prefix: "?", intermediates: "$", final: "p" }, yes);
    parser.registerDcsHandler({ intermediates: "$", final: "q" }, yes);
    for (const osc of [4, 10, 11, 12]) parser.registerOscHandler(osc, isQuestion);
    // The clipboard: `copied`.
    parser.registerOscHandler(52, yes);
  }

  /* --------------------------------------------------------- on the page */

  mount(box: HTMLElement): void {
    this.box = box;
    box.append(this.el);
    if (!this.term.element) this.term.open(this.el);
    // Only while it is on screen: a browser keeps about sixteen of these and drops the oldest.
    try {
      const webgl = new WebglAddon();
      webgl.onContextLoss(() => {
        webgl.dispose();
        if (this.webgl === webgl) this.webgl = undefined;
      });
      this.term.loadAddon(webgl);
      this.webgl = webgl;
    } catch {
      this.webgl = undefined; // No WebGL: xterm draws with the DOM.
    }
    this.observer = new ResizeObserver(() => this.fitSoon());
    this.observer.observe(box);
    this.arriving = true;
    this.detach = this.link.attach(this.id, this);
    this.fit();
  }

  unmount(): void {
    clearTimeout(this.fitTimer);
    // Its find bar goes with the page. Left on, it would go on selecting matches as output comes.
    this.endFind();
    this.observer?.disconnect();
    this.detach?.();
    this.detach = undefined;
    this.webgl?.dispose();
    this.webgl = undefined;
    this.box = undefined;
    this.el.remove();
  }

  dispose(): void {
    this.unmount();
    this.link.forget(this.id);
    this.term.dispose();
    this.waiting?.();
  }

  focus(): void {
    this.term.focus();
  }

  apply(prefs: Prefs): void {
    const { fontSize, fontFamily } = this.prefs;
    this.prefs = prefs;
    const scheme = schemeFor(prefs.scheme);
    Object.assign(this.term.options, {
      theme: scheme,
      fontSize: prefs.fontSize,
      fontFamily: prefs.fontFamily ? `"${prefs.fontFamily.replaceAll('"', "")}", ${FONT}` : FONT,
      cursorStyle: prefs.cursorStyle,
      cursorBlink: prefs.cursorBlink,
      cursorWidth: 2,
      // Programs choose their colours for a dark screen; on a light one yellow is unreadable.
      minimumContrastRatio: isLight(scheme.background) ? 4.5 : 1,
    });
    // Only then: asking for a size takes it from the page that was used last.
    if (prefs.fontSize !== fontSize || prefs.fontFamily !== fontFamily) this.fitSoon();
  }

  /* --------------------------------------------------------------- size */

  private fitSoon(): void {
    clearTimeout(this.fitTimer);
    this.fitTimer = setTimeout(() => this.fit(), FIT_MS);
  }

  /**
   * Ask for the size that fits here. The terminal itself changes only when the
   * server says so, in turn with the output, because what is on its way was
   * laid out for the old size. With two pages on one session the last one used
   * decides, and the other shows it at that size.
   */
  fit(): void {
    if (!this.box?.clientWidth || !this.box.clientHeight || document.visibilityState === "hidden") return;
    const size = this.fitter.proposeDimensions();
    if (!size || !Number.isFinite(size.cols) || !Number.isFinite(size.rows) || size.cols < 2 || size.rows < 1) return;
    if (size.cols !== this.term.cols || size.rows !== this.term.rows) this.link.resize(this.id, size.cols, size.rows);
  }

  resized(cols: number, rows: number): void {
    this.arriving = false;
    resizeInTurn(this.term, cols, rows, () => {
      if (!this.settled) return;
      this.flash.set({ size: `${cols} × ${rows}` });
      clearTimeout(this.sizeTimer);
      this.sizeTimer = setTimeout(() => this.flash.set({ size: "" }), 900);
    });
  }

  /* ------------------------------------------------------------- output */

  snapshot(data: string, cols: number, rows: number): void | Promise<void> {
    const { arriving } = this;
    resetInTurn(this.term, cols, rows);
    const wait = this.output(data);
    // Once it has that size, or it would be compared with the one before. Not for a snapshot that
    // comes later: this page may be idle, and the terminal in use on another at its size.
    if (arriving) this.term.write("", () => this.fit());
    setTimeout(() => (this.settled = true), 500);
    return wait;
  }

  output(data: string): void | Promise<void> {
    this.arriving = false;
    this.unwritten += data.length;
    this.term.write(data, () => {
      this.unwritten -= data.length;
      if (this.unwritten < BEHIND) {
        this.waiting?.();
        this.waiting = undefined;
      }
    });
    if (this.unwritten >= BEHIND) return new Promise((resolve) => (this.waiting = resolve));
  }

  bell(): void {
    this.flash.set(({ bell }) => ({ bell: bell + 1 }));
  }

  /** A program over there (vim, tmux) copies to the clipboard here. */
  copied(base64: string): void {
    if (!document.hasFocus()) return;
    try {
      void copyText(new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))));
    } catch {
      /* not base64 */
    }
  }

  /* -------------------------------------------------------------- input */

  private type(data: string): void {
    const { ctrl, alt } = this.sticky.get();
    if ((ctrl || alt) && data.length === 1) {
      this.sticky.set({ ctrl: false, alt: false });
      if (ctrl) data = String.fromCharCode(data.toUpperCase().charCodeAt(0) & 31);
      if (alt) data = `\x1b${data}`;
    }
    this.link.input(this.id, data);
  }

  /** From the on-screen keys. `cursor` is the last letter of an arrow, Home or End. */
  press(key: string | { cursor: string }): void {
    this.fit();
    if (typeof key === "string") this.type(key);
    else this.type(`${this.term.modes.applicationCursorKeysMode ? "\x1bO" : "\x1b["}${key.cursor}`);
    this.term.scrollToBottom();
  }

  /** False keeps the key from the shell; the browser still acts on it unless it is prevented. */
  private key(e: KeyboardEvent): boolean {
    if (e.type === "keydown") this.fit();
    if (e.isComposing) return true;
    const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    const letter = letterOf(e);
    const copy =
      (mod && !e.altKey && letter === "c" && (e.shiftKey || isMac || this.term.hasSelection())) ||
      (e.ctrlKey && !e.shiftKey && e.key === "Insert");
    if (copy) {
      if (e.type === "keydown") void this.copy();
      // Ctrl+Shift+C opens the browser's inspector otherwise.
      e.preventDefault();
      return false;
    }
    // Left to the browser, whose paste event needs no permission.
    if ((mod && !e.altKey && letter === "v") || (e.shiftKey && !e.ctrlKey && e.key === "Insert")) return false;
    const command = commandFor(e, isMac);
    if (command === undefined) return true;
    if (e.type === "keydown") this.hooks?.command(command);
    e.preventDefault();
    e.stopPropagation();
    return false;
  }

  async copy(): Promise<void> {
    const text = this.term.getSelection();
    if (!text) return;
    if (await copyText(text)) this.term.clearSelection();
    else this.hooks?.toast("The browser did not allow copying.");
  }

  /** Everything, scrollback included: for a phone, where there is no dragging a selection. */
  async copyAll(): Promise<void> {
    this.term.selectAll();
    const text = this.term.getSelection().trimEnd();
    this.term.clearSelection();
    this.hooks?.toast((await copyText(text)) ? "Copied everything in this terminal." : "The browser did not allow copying.");
  }

  private pasted(e: ClipboardEvent): void {
    e.preventDefault();
    e.stopPropagation();
    void this.paste(e.clipboardData?.getData("text/plain") ?? "");
  }

  async pasteFromClipboard(): Promise<void> {
    const text = await readClipboard();
    if (text === undefined) this.hooks?.toast(`The browser did not allow reading the clipboard. Press ${isMac ? "⌘V" : "Ctrl+V"} instead.`);
    else await this.paste(text);
  }

  async paste(raw: string): Promise<void> {
    const text = safePaste(raw);
    if (!text) return;
    // With bracketed paste the shell waits for Enter. Without, every line runs as it lands.
    const runs = /[\r\n]/.test(text.trimEnd()) && !this.term.modes.bracketedPasteMode;
    if (runs && this.prefs.confirmPaste && this.hooks && !(await this.hooks.confirmPaste(text))) return this.focus();
    this.term.paste(text);
    this.focus();
  }

  private rightClick(e: MouseEvent): void {
    // A program that has the mouse gets it, unless Shift is held, as in every terminal.
    if (this.term.modes.mouseTrackingMode !== "none" && !e.shiftKey) return e.preventDefault();
    e.preventDefault();
    e.stopPropagation();
    if (this.prefs.rightClick === "paste") void (this.term.hasSelection() ? this.copy() : this.pasteFromClipboard());
    else this.hooks?.menu({ x: e.clientX, y: e.clientY });
  }

  private follow(e: MouseEvent, uri: string): void {
    // A plain click is how people place the focus. On a touch screen there is nothing to hold down.
    const touch = matchMedia("(pointer: coarse)").matches;
    if (!touch && !(isMac ? e.metaKey : e.ctrlKey)) return this.hooks?.toast(`${isMac ? "⌘" : "Ctrl"}+click opens the link.`);
    if (/^https?:/i.test(uri)) window.open(uri, "_blank", "noopener,noreferrer");
  }

  /* --------------------------------------------------------------- find */

  find(text: string, opts: { back?: boolean; matchCase: boolean; regex: boolean; typing?: boolean }): void {
    if (!text) return this.endFind();
    this.finding = true;
    const options: ISearchOptions = {
      caseSensitive: opts.matchCase,
      regex: opts.regex,
      incremental: opts.typing,
      decorations: {
        matchBackground: "#8a6416",
        matchOverviewRuler: "#e5a33c",
        activeMatchBackground: "#e5a33c",
        activeMatchColorOverviewRuler: "#f5bb63",
      },
    };
    try {
      if (opts.back) this.search.findPrevious(text, options);
      else this.search.findNext(text, options);
    } catch {
      this.found.set({ index: -1, count: 0 }); // Half a regular expression.
    }
  }

  endFind(): void {
    this.finding = false;
    this.search.clearDecorations();
    this.found.set({ index: -1, count: 0 });
  }
}

function windows(host: HostState) {
  return host.windowsBuild ? { windowsPty: { backend: "conpty" as const, buildNumber: host.windowsBuild } } : {};
}
