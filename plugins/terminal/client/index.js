var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var _a, _b, _c2, _d, _e3, _f, _g, _h, _i2;
const m$3 = window.__dispatch.deps["jsxRuntime"];
const pick$3 = (k3) => m$3[k3];
const Fragment = /* @__PURE__ */ pick$3("Fragment");
const jsx = /* @__PURE__ */ pick$3("jsx");
const jsxs = /* @__PURE__ */ pick$3("jsxs");
const m$2 = window.__dispatch.deps["react"];
const pick$2 = (k3) => m$2[k3];
const createContext = /* @__PURE__ */ pick$2("createContext");
const useCallback = /* @__PURE__ */ pick$2("useCallback");
const useContext = /* @__PURE__ */ pick$2("useContext");
const useEffect = /* @__PURE__ */ pick$2("useEffect");
const useLayoutEffect = /* @__PURE__ */ pick$2("useLayoutEffect");
const useMemo = /* @__PURE__ */ pick$2("useMemo");
const useRef = /* @__PURE__ */ pick$2("useRef");
const useState = /* @__PURE__ */ pick$2("useState");
const useSyncExternalStore = /* @__PURE__ */ pick$2("useSyncExternalStore");
const m$1 = window.__dispatch.deps["lucide"];
const pick$1 = (k3) => m$1[k3];
const ArrowDown = /* @__PURE__ */ pick$1("ArrowDown");
const ArrowUp = /* @__PURE__ */ pick$1("ArrowUp");
const CaseSensitive = /* @__PURE__ */ pick$1("CaseSensitive");
const ChevronDown = /* @__PURE__ */ pick$1("ChevronDown");
const ClipboardPaste = /* @__PURE__ */ pick$1("ClipboardPaste");
const Columns2 = /* @__PURE__ */ pick$1("Columns2");
const Copy = /* @__PURE__ */ pick$1("Copy");
const CopyCheck = /* @__PURE__ */ pick$1("CopyCheck");
const EllipsisVertical = /* @__PURE__ */ pick$1("EllipsisVertical");
const Eraser = /* @__PURE__ */ pick$1("Eraser");
const Pencil = /* @__PURE__ */ pick$1("Pencil");
const Plus = /* @__PURE__ */ pick$1("Plus");
const Regex = /* @__PURE__ */ pick$1("Regex");
const RotateCw = /* @__PURE__ */ pick$1("RotateCw");
const Rows2 = /* @__PURE__ */ pick$1("Rows2");
const Search = /* @__PURE__ */ pick$1("Search");
const Settings2 = /* @__PURE__ */ pick$1("Settings2");
const SquareArrowOutUpRight = /* @__PURE__ */ pick$1("SquareArrowOutUpRight");
const SquareTerminal = /* @__PURE__ */ pick$1("SquareTerminal");
const TextSelect = /* @__PURE__ */ pick$1("TextSelect");
const X$2 = /* @__PURE__ */ pick$1("X");
function defineClientPlugin(mod) {
  return mod;
}
const DEFAULT_PREFS = {
  defaultShell: "",
  customShell: "",
  scheme: "dispatch",
  fontSize: 13,
  fontFamily: "",
  cursorStyle: "bar",
  cursorBlink: true,
  copyOnSelect: false,
  rightClick: "menu",
  confirmPaste: true,
  scrollback: 5e3
};
const SILENCE_MS = 45e3;
function createStore(initial) {
  let value = initial;
  const listeners = /* @__PURE__ */ new Set();
  return {
    get: () => value,
    set(patch) {
      value = { ...value, ...typeof patch === "function" ? patch(value) : patch };
      for (const fn2 of [...listeners]) fn2();
    },
    subscribe(fn2) {
      listeners.add(fn2);
      return () => void listeners.delete(fn2);
    }
  };
}
function useStore(store, pick2) {
  return useSyncExternalStore(store.subscribe, () => pick2(store.get()));
}
const PIECE = 64 * 1024;
const RETRY_MS = [250, 500, 1e3, 2e3, 4e3];
const INPUT_TRIES = 6;
function randomId() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b2) => b2.toString(16).padStart(2, "0")).join("");
}
async function errorOf(res) {
  const body = await res.json().catch(() => null);
  return typeof (body == null ? void 0 : body.error) === "string" ? body.error : `the server answered ${res.status}`;
}
class Link {
  constructor(api, onProblem) {
    __publicField(this, "state", createStore({
      status: "connecting",
      ready: false,
      sessions: {},
      ending: {},
      unread: {},
      prefs: DEFAULT_PREFS,
      host: { shells: [], defaultShell: "" }
    }));
    __publicField(this, "colors");
    __publicField(this, "viewers", /* @__PURE__ */ new Map());
    __publicField(this, "offsets", /* @__PURE__ */ new Map());
    /** The size each screen here was last drawn at. */
    __publicField(this, "sizes", /* @__PURE__ */ new Map());
    __publicField(this, "queues", /* @__PURE__ */ new Map());
    __publicField(this, "page", randomId());
    __publicField(this, "seq", 0);
    __publicField(this, "wanted", false);
    __publicField(this, "looping", false);
    __publicField(this, "view");
    /** What the server has us down for on the present stream. */
    __publicField(this, "attached", /* @__PURE__ */ new Set());
    __publicField(this, "abort");
    __publicField(this, "wake");
    /** Try again now: the network is back, or somebody is looking. */
    __publicField(this, "nudge", () => {
      var _a2;
      if (this.state.get().status !== "live") (_a2 = this.wake) == null ? void 0 : _a2.call(this);
    });
    /**
     * One after the other. Leaving a terminal and coming straight back is a detach
     * and an attach, and the other way round they leave it silent. One that fails
     * needs nothing more: the stream it was for has gone too.
     */
    __publicField(this, "telling", Promise.resolve());
    this.api = api;
    this.onProblem = onProblem;
  }
  /* ------------------------------------------------------------- stream */
  open() {
    var _a2;
    this.wanted = true;
    (_a2 = this.wake) == null ? void 0 : _a2.call(this);
    if (!this.looping) void this.loop();
  }
  close() {
    var _a2, _b2;
    this.wanted = false;
    (_a2 = this.abort) == null ? void 0 : _a2.abort();
    (_b2 = this.wake) == null ? void 0 : _b2.call(this);
  }
  async loop() {
    this.looping = true;
    let failures = 0;
    while (this.wanted) {
      let planned = false;
      try {
        planned = await this.stream(() => failures = 0);
      } catch (err) {
        if (err instanceof Refusal) this.state.set({ problem: err.message });
      }
      this.view = void 0;
      this.attached.clear();
      if (!this.wanted) break;
      if (planned) continue;
      this.state.set({ status: failures ? "lost" : "connecting" });
      const wait = RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)];
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, wait);
        this.wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      this.wake = void 0;
    }
    this.looping = false;
    if (this.wanted) void this.loop();
  }
  /** One stream, start to end. True when the server ended it on purpose. */
  async stream(onLive) {
    const abort = this.abort = new AbortController();
    let watchdog = setTimeout(() => abort.abort(), SILENCE_MS);
    const attach = [...this.viewers.keys()].map((s15) => this.attachment(s15));
    this.attached = new Set(attach.map((a) => a.s));
    try {
      const res = await this.api.fetch("stream", { ...post({ attach, colors: this.colors }), signal: abort.signal });
      if (!res.ok || !res.body) throw new Refusal(await errorOf(res));
      const reader = res.body.getReader();
      const utf8 = new TextDecoder();
      let rest = "";
      for (; ; ) {
        const { done, value } = await reader.read();
        if (done) return false;
        clearTimeout(watchdog);
        watchdog = setTimeout(() => abort.abort(), SILENCE_MS);
        const lines = (rest + utf8.decode(value, { stream: true })).split("\n");
        rest = lines.pop();
        for (const line of lines) {
          const frame = JSON.parse(line);
          if (frame.t === "again") return true;
          if (frame.t === "hello") onLive();
          await this.take(frame);
        }
      }
    } finally {
      clearTimeout(watchdog);
      abort.abort();
    }
  }
  /** The object there is, when nothing in it changed: a new one has every terminal drawn afresh. */
  same(next) {
    const { prefs } = this.state.get();
    const keys = Object.keys({ ...prefs, ...next });
    return keys.every((k3) => prefs[k3] === next[k3]) ? prefs : next;
  }
  take(frame) {
    var _a2, _b2, _c3, _d2;
    const { state } = this;
    switch (frame.t) {
      case "hello": {
        this.view = frame.view;
        const sessions = Object.fromEntries(frame.sessions.map((s15) => [s15.id, s15]));
        for (const s15 of this.offsets.keys()) if (!sessions[s15]) this.offsets.delete(s15);
        state.set({ status: "live", problem: void 0, ready: true, sessions, prefs: this.same(frame.prefs), host: frame.host });
        for (const s15 of this.viewers.keys()) if (!this.attached.has(s15)) this.tellAttach(s15);
        for (const s15 of this.attached) if (!this.viewers.has(s15)) this.tellDetach(s15);
        return;
      }
      case "prefs":
        return state.set({ prefs: this.same(frame.prefs), host: frame.host });
      case "info":
        return state.set((st2) => ({ sessions: { ...st2.sessions, [frame.session.id]: frame.session } }));
      case "gone":
        this.offsets.delete(frame.s);
        this.queues.delete(frame.s);
        return state.set((st2) => ({ sessions: without$1(st2.sessions, frame.s), ending: without$1(st2.ending, frame.s), unread: without$1(st2.unread, frame.s) }));
      case "act":
        if (this.viewers.has(frame.s)) return;
        return state.set((st2) => ({
          unread: { ...st2.unread, [frame.s]: frame.bell ? "bell" : st2.unread[frame.s] ?? "output" }
        }));
      case "bell":
        return (_a2 = this.viewers.get(frame.s)) == null ? void 0 : _a2.bell();
      case "copy":
        return (_b2 = this.viewers.get(frame.s)) == null ? void 0 : _b2.copied(frame.d);
      case "snap":
        if (!this.viewers.has(frame.s)) return;
        this.offsets.set(frame.s, frame.n);
        this.sizes.set(frame.s, { cols: frame.cols, rows: frame.rows });
        return (_c3 = this.viewers.get(frame.s)) == null ? void 0 : _c3.snapshot(frame.d, frame.cols, frame.rows);
      case "o": {
        const viewer = this.viewers.get(frame.s);
        const at2 = this.offsets.get(frame.s);
        if (!viewer || at2 === void 0 || frame.n <= at2) return;
        const start = frame.n - frame.d.length;
        if (at2 < start) {
          this.offsets.delete(frame.s);
          return this.tellAttach(frame.s);
        }
        this.offsets.set(frame.s, frame.n);
        return viewer.output(frame.d.slice(at2 - start));
      }
      case "size":
        if (!this.viewers.has(frame.s)) return;
        this.sizes.set(frame.s, { cols: frame.cols, rows: frame.rows });
        return (_d2 = this.viewers.get(frame.s)) == null ? void 0 : _d2.resized(frame.cols, frame.rows);
      case "hb":
      case "again":
        return;
    }
  }
  /* ------------------------------------------------------------ viewers */
  attachment(s15) {
    const n = this.offsets.get(s15);
    const size = this.sizes.get(s15);
    return { s: s15, ...n !== void 0 && size ? { from: { n, ...size } } : {} };
  }
  /** Returns the way to stop. The screen may be kept: attaching again resumes from where it stopped. */
  attach(s15, viewer) {
    this.viewers.set(s15, viewer);
    this.state.set((st2) => st2.unread[s15] ? { unread: without$1(st2.unread, s15) } : {});
    this.tellAttach(s15);
    return () => {
      if (this.viewers.get(s15) !== viewer) return;
      this.viewers.delete(s15);
      this.tellDetach(s15);
    };
  }
  /** The viewer's screen is gone, so there is nothing to resume. */
  forget(s15) {
    this.offsets.delete(s15);
  }
  tellAttach(s15) {
    if (!this.view) return;
    this.attached.add(s15);
    this.tell(`views/${this.view}/attach`, this.attachment(s15));
  }
  tellDetach(s15) {
    if (!this.view) return;
    this.attached.delete(s15);
    this.tell(`views/${this.view}/detach`, { s: s15 });
  }
  tell(path, body) {
    this.telling = this.telling.then(() => this.api.fetch(path, post(body))).catch(() => {
    });
  }
  /* ----------------------------------------------------------- requests */
  /** One request at a time per session, so that keys arrive in the order they were pressed. */
  input(s15, text) {
    const q2 = this.queues.get(s15) ?? { text: "", sending: false };
    this.queues.set(s15, q2);
    q2.text += text;
    if (!q2.sending) void this.send(s15, q2);
  }
  async send(s15, q2) {
    q2.sending = true;
    while (q2.text) {
      const d = cut(q2.text, PIECE);
      q2.text = q2.text.slice(d.length);
      const body = post({ d, page: this.page, seq: ++this.seq });
      let sent = false;
      for (let i8 = 0; i8 < INPUT_TRIES && !sent; i8++) {
        if (i8) await new Promise((r8) => setTimeout(r8, 250 * i8));
        try {
          const res = await this.api.fetch(`sessions/${s15}/input`, body);
          sent = res.ok || res.status !== 503 && res.status < 500;
        } catch {
        }
      }
      if (!sent) {
        q2.text = "";
        this.onProblem("Dispatch is not answering, so what you typed was not sent.");
      }
    }
    q2.sending = false;
  }
  async create(req) {
    const res = await this.api.fetch("sessions", post(req));
    if (!res.ok) throw new Error(await errorOf(res));
    const session = await res.json();
    this.state.set((st2) => ({ sessions: { ...st2.sessions, [session.id]: st2.sessions[session.id] ?? session } }));
    return session;
  }
  resize(s15, cols, rows) {
    void this.ask(`sessions/${s15}/resize`, { cols, rows }, true);
  }
  rename(s15, name) {
    void this.ask(`sessions/${s15}/rename`, { name });
  }
  clear(s15) {
    void this.ask(`sessions/${s15}/clear`, {});
  }
  restart(s15) {
    void this.ask(`sessions/${s15}/restart`, {});
  }
  async end(s15) {
    this.state.set((st2) => ({ ending: { ...st2.ending, [s15]: true } }));
    if (!await this.ask(`sessions/${s15}/close`, {})) this.state.set((st2) => ({ ending: without$1(st2.ending, s15) }));
  }
  setPrefs(patch) {
    this.state.set((st2) => ({ prefs: { ...st2.prefs, ...patch } }));
    void this.ask("prefs", patch);
  }
  setColors(colors) {
    this.colors = colors;
    if (this.view) void this.ask("colors", colors, true);
  }
  /** Resolves to whether it was done. */
  async ask(path, body, quiet = false) {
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
class Refusal extends Error {
}
function post(body) {
  return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}
function without$1(map, key) {
  const { [key]: _3, ...rest } = map;
  return rest;
}
function cut(text, max) {
  if (text.length <= max) return text;
  const last = text.charCodeAt(max - 1);
  return text.slice(0, last >= 55296 && last <= 56319 ? max - 1 : max);
}
const NAMES = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];
function make(background, foreground, cursor, selection, normal, bright) {
  const theme = {
    background,
    foreground,
    cursor,
    cursorAccent: background,
    selectionBackground: selection
  };
  NAMES.forEach((n, i8) => {
    theme[n] = normal[i8];
    theme[`bright${n[0].toUpperCase()}${n.slice(1)}`] = bright[i8];
  });
  return theme;
}
const DARK = [
  ["#1b2027", "#ec5f6a", "#5fc46b", "#e5a33c", "#6aa9f7", "#b394f8", "#56c2d6", "#c4cad2"],
  ["#5c6573", "#f4818a", "#82d98c", "#f5bb63", "#8fc1fb", "#cbb5fd", "#82d9e8", "#f2f4f7"]
];
const LIGHT = [
  ["#24292f", "#c0303d", "#1a7f37", "#8f5a00", "#0a5fc2", "#7a3fcf", "#0c7285", "#5b6470"],
  ["#57606a", "#a40e26", "#116329", "#6f4400", "#0550ae", "#6229b8", "#075b6b", "#24292f"]
];
const FIXED = {
  "tokyo-night": {
    label: "Tokyo Night",
    scheme: make(
      "#1a1b26",
      "#c0caf5",
      "#c0caf5",
      "#33467c99",
      ["#15161e", "#f7768e", "#9ece6a", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff", "#a9b1d6"],
      ["#565f89", "#ff899d", "#b9f27c", "#ffc777", "#8db0ff", "#c7a9ff", "#a4daff", "#c0caf5"]
    )
  },
  catppuccin: {
    label: "Catppuccin Mocha",
    scheme: make(
      "#1e1e2e",
      "#cdd6f4",
      "#f5e0dc",
      "#585b7099",
      ["#45475a", "#f38ba8", "#a6e3a1", "#f9e2af", "#89b4fa", "#f5c2e7", "#94e2d5", "#bac2de"],
      ["#6c7086", "#f7a5bc", "#b8ecb4", "#fbeac3", "#a5c5fb", "#f8d4ee", "#aeeae0", "#e4e9fb"]
    )
  },
  dracula: {
    label: "Dracula",
    scheme: make(
      "#282a36",
      "#f8f8f2",
      "#f8f8f2",
      "#44475acc",
      ["#21222c", "#ff5555", "#50fa7b", "#f1fa8c", "#bd93f9", "#ff79c6", "#8be9fd", "#f8f8f2"],
      ["#6272a4", "#ff6e6e", "#69ff94", "#ffffa5", "#d6acff", "#ff92df", "#a4ffff", "#ffffff"]
    )
  },
  nord: {
    label: "Nord",
    scheme: make(
      "#2e3440",
      "#d8dee9",
      "#d8dee9",
      "#434c5ecc",
      ["#3b4252", "#bf616a", "#a3be8c", "#ebcb8b", "#81a1c1", "#b48ead", "#88c0d0", "#e5e9f0"],
      ["#616e88", "#d0737c", "#b1cd9a", "#f0d49d", "#92b1d0", "#c39dbc", "#8fbcbb", "#eceff4"]
    )
  },
  gruvbox: {
    label: "Gruvbox",
    scheme: make(
      "#282828",
      "#ebdbb2",
      "#ebdbb2",
      "#504945cc",
      ["#1d2021", "#cc241d", "#98971a", "#d79921", "#458588", "#b16286", "#689d6a", "#a89984"],
      ["#928374", "#fb4934", "#b8bb26", "#fabd2f", "#83a598", "#d3869b", "#8ec07c", "#ebdbb2"]
    )
  },
  "solarized-light": {
    label: "Solarized Light",
    scheme: make(
      "#fdf6e3",
      "#586e75",
      "#586e75",
      "#d9d2bdcc",
      ["#073642", "#dc322f", "#859900", "#b58900", "#268bd2", "#d33682", "#2aa198", "#657b83"],
      ["#586e75", "#cb4b16", "#6f8000", "#957000", "#1f74b0", "#6c71c4", "#1f867e", "#073642"]
    )
  }
};
const SCHEMES = [{ id: "dispatch", label: "Match Dispatch" }, ...Object.entries(FIXED).map(([id, { label }]) => ({ id, label }))];
const PALETTE = [
  "app",
  "surface",
  "panel",
  "elevated",
  "overlay",
  "inset",
  "line",
  "line-strong",
  "line-soft",
  "text-primary",
  "text-secondary",
  "text-muted",
  "text-faint",
  "accent",
  "accent-hi",
  "accent-ghost",
  "accent-line",
  "accent-fg",
  "danger",
  "danger-ghost",
  "danger-line",
  "warn",
  "warn-ghost",
  "success",
  "hover",
  "active",
  "selected",
  "cat-1",
  "cat-2",
  "cat-3",
  "cat-5",
  "cat-6",
  "cat-7"
];
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--p-${name}`).trim();
function luminance(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return Number.isNaN(n) || hex.length !== 7 ? 0 : (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
}
function schemeFor(id, read = cssVar) {
  const fixed = FIXED[id];
  if (fixed) return fixed.scheme;
  const background = read("inset") || "#0a0c0f";
  const accent = read("accent") || "#e5a33c";
  const [normal, bright] = isLight(background) ? LIGHT : DARK;
  return make(background, read("text-primary") || "#e6e8eb", accent, isLight(background) ? "#0a5fc233" : "#6aa9f74d", normal, bright);
}
const isLight = (background) => luminance(background) > 0.5;
const colorsOf = (s15) => ({ fg: s15.foreground, bg: s15.background, cursor: s15.cursor });
/**
 * Copyright (c) 2014-2024 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 */
var h = 2, _$2 = 1, o = class {
  activate(e) {
    this._terminal = e;
  }
  dispose() {
  }
  fit() {
    let e = this.proposeDimensions();
    if (!e || !this._terminal || isNaN(e.cols) || isNaN(e.rows)) return;
    let t = this._terminal._core;
    (this._terminal.rows !== e.rows || this._terminal.cols !== e.cols) && (t._renderService.clear(), this._terminal.resize(e.cols, e.rows));
  }
  proposeDimensions() {
    var _a2;
    if (!this._terminal || !this._terminal.element || !this._terminal.element.parentElement) return;
    let t = this._terminal._core._renderService.dimensions;
    if (t.css.cell.width === 0 || t.css.cell.height === 0) return;
    let s15 = this._terminal.options.scrollback === 0 ? 0 : ((_a2 = this._terminal.options.overviewRuler) == null ? void 0 : _a2.width) || 14, r8 = window.getComputedStyle(this._terminal.element.parentElement), l2 = parseInt(r8.getPropertyValue("height")), a = Math.max(0, parseInt(r8.getPropertyValue("width"))), i8 = window.getComputedStyle(this._terminal.element), n = { top: parseInt(i8.getPropertyValue("padding-top")), bottom: parseInt(i8.getPropertyValue("padding-bottom")), right: parseInt(i8.getPropertyValue("padding-right")), left: parseInt(i8.getPropertyValue("padding-left")) }, m2 = n.top + n.bottom, d = n.right + n.left, c = l2 - m2, p = a - d - s15;
    return { cols: Math.max(h, Math.floor(p / t.css.cell.width)), rows: Math.max(_$2, Math.floor(c / t.css.cell.height)) };
  }
};
/**
 * Copyright (c) 2014-2024 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 */
var Re$1 = class Re {
  constructor() {
    this.listeners = [], this.unexpectedErrorHandler = function(e) {
      setTimeout(() => {
        throw e.stack ? ae$2.isErrorNoTelemetry(e) ? new ae$2(e.message + `

` + e.stack) : new Error(e.message + `

` + e.stack) : e;
      }, 0);
    };
  }
  addListener(e) {
    return this.listeners.push(e), () => {
      this._removeListener(e);
    };
  }
  emit(e) {
    this.listeners.forEach((t) => {
      t(e);
    });
  }
  _removeListener(e) {
    this.listeners.splice(this.listeners.indexOf(e), 1);
  }
  setUnexpectedErrorHandler(e) {
    this.unexpectedErrorHandler = e;
  }
  getUnexpectedErrorHandler() {
    return this.unexpectedErrorHandler;
  }
  onUnexpectedError(e) {
    this.unexpectedErrorHandler(e), this.emit(e);
  }
  onUnexpectedExternalError(e) {
    this.unexpectedErrorHandler(e);
  }
}, pt = new Re$1();
function le$1(r8) {
  ft$1(r8) || pt.onUnexpectedError(r8);
}
var Ce$2 = "Canceled";
function ft$1(r8) {
  return r8 instanceof ee$2 ? true : r8 instanceof Error && r8.name === Ce$2 && r8.message === Ce$2;
}
var ee$2 = class ee extends Error {
  constructor() {
    super(Ce$2), this.name = this.message;
  }
};
var ae$2 = class r extends Error {
  constructor(e) {
    super(e), this.name = "CodeExpectedError";
  }
  static fromError(e) {
    if (e instanceof r) return e;
    let t = new r();
    return t.message = e.message, t.stack = e.stack, t;
  }
  static isErrorNoTelemetry(e) {
    return e.name === "CodeExpectedError";
  }
};
var Qe$1;
((h2) => {
  function r8(u) {
    return u < 0;
  }
  h2.isLessThan = r8;
  function e(u) {
    return u <= 0;
  }
  h2.isLessThanOrEqual = e;
  function t(u) {
    return u > 0;
  }
  h2.isGreaterThan = t;
  function n(u) {
    return u === 0;
  }
  h2.isNeitherLessOrGreaterThan = n, h2.greaterThan = 1, h2.lessThan = -1, h2.neitherLessOrGreaterThan = 0;
})(Qe$1 || (Qe$1 = {}));
function Pe$2(r8, e) {
  let t = this, n = false, i8;
  return function() {
    if (n) return i8;
    if (n = true, e) ;
    else i8 = r8.apply(t, arguments);
    return i8;
  };
}
var Le$1;
((z2) => {
  function r8(m2) {
    return m2 && typeof m2 == "object" && typeof m2[Symbol.iterator] == "function";
  }
  z2.is = r8;
  let e = Object.freeze([]);
  function t() {
    return e;
  }
  z2.empty = t;
  function* n(m2) {
    yield m2;
  }
  z2.single = n;
  function i8(m2) {
    return r8(m2) ? m2 : n(m2);
  }
  z2.wrap = i8;
  function s15(m2) {
    return m2 || e;
  }
  z2.from = s15;
  function* a(m2) {
    for (let _3 = m2.length - 1; _3 >= 0; _3--) yield m2[_3];
  }
  z2.reverse = a;
  function h2(m2) {
    return !m2 || m2[Symbol.iterator]().next().done === true;
  }
  z2.isEmpty = h2;
  function u(m2) {
    return m2[Symbol.iterator]().next().value;
  }
  z2.first = u;
  function p(m2, _3) {
    let y = 0;
    for (let L3 of m2) if (_3(L3, y++)) return true;
    return false;
  }
  z2.some = p;
  function T(m2, _3) {
    for (let y of m2) if (_3(y)) return y;
  }
  z2.find = T;
  function* v3(m2, _3) {
    for (let y of m2) _3(y) && (yield y);
  }
  z2.filter = v3;
  function* I2(m2, _3) {
    let y = 0;
    for (let L3 of m2) yield _3(L3, y++);
  }
  z2.map = I2;
  function* E(m2, _3) {
    let y = 0;
    for (let L3 of m2) yield* _3(L3, y++);
  }
  z2.flatMap = E;
  function* S2(...m2) {
    for (let _3 of m2) yield* _3;
  }
  z2.concat = S2;
  function D3(m2, _3, y) {
    let L3 = y;
    for (let X2 of m2) L3 = _3(L3, X2);
    return L3;
  }
  z2.reduce = D3;
  function* x(m2, _3, y = m2.length) {
    for (_3 < 0 && (_3 += m2.length), y < 0 ? y += m2.length : y > m2.length && (y = m2.length); _3 < y; _3++) yield m2[_3];
  }
  z2.slice = x;
  function J2(m2, _3 = Number.POSITIVE_INFINITY) {
    let y = [];
    if (_3 === 0) return [y, m2];
    let L3 = m2[Symbol.iterator]();
    for (let X2 = 0; X2 < _3; X2++) {
      let Se2 = L3.next();
      if (Se2.done) return [y, z2.empty()];
      y.push(Se2.value);
    }
    return [y, { [Symbol.iterator]() {
      return L3;
    } }];
  }
  z2.consume = J2;
  async function q2(m2) {
    let _3 = [];
    for await (let y of m2) _3.push(y);
    return Promise.resolve(_3);
  }
  z2.asyncToArray = q2;
})(Le$1 || (Le$1 = {}));
function pe$3(r8) {
  return r8;
}
function te$2(r8, e) {
}
function Q$2(r8) {
  if (Le$1.is(r8)) {
    let e = [];
    for (let t of r8) if (t) try {
      t.dispose();
    } catch (n) {
      e.push(n);
    }
    if (e.length === 1) throw e[0];
    if (e.length > 1) throw new AggregateError(e, "Encountered errors while disposing of store");
    return Array.isArray(r8) ? [] : r8;
  } else if (r8) return r8.dispose(), r8;
}
function me$2(...r8) {
  let e = A$1(() => Q$2(r8));
  return e;
}
function A$1(r8) {
  let e = pe$3({ dispose: Pe$2(() => {
    r8();
  }) });
  return e;
}
var he$3 = class he {
  constructor() {
    this._toDispose = /* @__PURE__ */ new Set();
    this._isDisposed = false;
  }
  dispose() {
    this._isDisposed || (this._isDisposed = true, this.clear());
  }
  get isDisposed() {
    return this._isDisposed;
  }
  clear() {
    if (this._toDispose.size !== 0) try {
      Q$2(this._toDispose);
    } finally {
      this._toDispose.clear();
    }
  }
  add(e) {
    if (!e) return e;
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._isDisposed ? he.DISABLE_DISPOSED_WARNING || console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack) : this._toDispose.add(e), e;
  }
  delete(e) {
    if (e) {
      if (e === this) throw new Error("Cannot dispose a disposable on itself!");
      this._toDispose.delete(e), e.dispose();
    }
  }
  deleteAndLeak(e) {
    e && this._toDispose.has(e) && (this._toDispose.delete(e), te$2());
  }
};
he$3.DISABLE_DISPOSED_WARNING = false;
var H$3 = he$3, k$2 = class k {
  constructor() {
    this._store = new H$3();
    te$2(this._store);
  }
  dispose() {
    this._store.dispose();
  }
  _register(e) {
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._store.add(e);
  }
};
k$2.None = Object.freeze({ dispose() {
} });
var F$2 = class F {
  constructor() {
    this._isDisposed = false;
  }
  get value() {
    return this._isDisposed ? void 0 : this._value;
  }
  set value(e) {
    var _a2;
    this._isDisposed || e === this._value || ((_a2 = this._value) == null ? void 0 : _a2.dispose(), this._value = e);
  }
  clear() {
    this.value = void 0;
  }
  dispose() {
    var _a2;
    this._isDisposed = true, (_a2 = this._value) == null ? void 0 : _a2.dispose(), this._value = void 0;
  }
  clearAndLeak() {
    let e = this._value;
    return this._value = void 0, e;
  }
};
var _t$1 = globalThis.performance && typeof globalThis.performance.now == "function", Te$3 = class r2 {
  static create(e) {
    return new r2(e);
  }
  constructor(e) {
    this._now = _t$1 && e === false ? Date.now : globalThis.performance.now.bind(globalThis.performance), this._startTime = this._now(), this._stopTime = -1;
  }
  stop() {
    this._stopTime = this._now();
  }
  reset() {
    this._startTime = this._now(), this._stopTime = -1;
  }
  elapsed() {
    return this._stopTime !== -1 ? this._stopTime - this._startTime : this._now() - this._startTime;
  }
};
var ie$2;
((re2) => {
  re2.None = () => k$2.None;
  function t(d, o2) {
    return I2(d, () => {
    }, 0, void 0, true, void 0, o2);
  }
  re2.defer = t;
  function n(d) {
    return (o2, c = null, l2) => {
      let f = false, b2;
      return b2 = d((g2) => {
        if (!f) return b2 ? b2.dispose() : f = true, o2.call(c, g2);
      }, null, l2), f && b2.dispose(), b2;
    };
  }
  re2.once = n;
  function i8(d, o2, c) {
    return T((l2, f = null, b2) => d((g2) => l2.call(f, o2(g2)), null, b2), c);
  }
  re2.map = i8;
  function s15(d, o2, c) {
    return T((l2, f = null, b2) => d((g2) => {
      o2(g2), l2.call(f, g2);
    }, null, b2), c);
  }
  re2.forEach = s15;
  function a(d, o2, c) {
    return T((l2, f = null, b2) => d((g2) => o2(g2) && l2.call(f, g2), null, b2), c);
  }
  re2.filter = a;
  function h2(d) {
    return d;
  }
  re2.signal = h2;
  function u(...d) {
    return (o2, c = null, l2) => {
      let f = me$2(...d.map((b2) => b2((g2) => o2.call(c, g2))));
      return v3(f, l2);
    };
  }
  re2.any = u;
  function p(d, o2, c, l2) {
    let f = c;
    return i8(d, (b2) => (f = o2(f, b2), f), l2);
  }
  re2.reduce = p;
  function T(d, o2) {
    let c, l2 = { onWillAddFirstListener() {
      c = d(f.fire, f);
    }, onDidRemoveLastListener() {
      c == null ? void 0 : c.dispose();
    } };
    let f = new C$3(l2);
    return o2 == null ? void 0 : o2.add(f), f.event;
  }
  function v3(d, o2) {
    return o2 instanceof Array ? o2.push(d) : o2 && o2.add(d), d;
  }
  function I2(d, o2, c = 100, l2 = false, f = false, b2, g2) {
    let w2, R, U2, se3 = 0, Z2, Ve2 = { leakWarningThreshold: b2, onWillAddFirstListener() {
      w2 = d((dt2) => {
        se3++, R = o2(R, dt2), l2 && !U2 && (oe.fire(R), R = void 0), Z2 = () => {
          let ht = R;
          R = void 0, U2 = void 0, (!l2 || se3 > 1) && oe.fire(ht), se3 = 0;
        }, typeof c == "number" ? (clearTimeout(U2), U2 = setTimeout(Z2, c)) : U2 === void 0 && (U2 = 0, queueMicrotask(Z2));
      });
    }, onWillRemoveListener() {
      f && se3 > 0 && (Z2 == null ? void 0 : Z2());
    }, onDidRemoveLastListener() {
      Z2 = void 0, w2.dispose();
    } };
    let oe = new C$3(Ve2);
    return g2 == null ? void 0 : g2.add(oe), oe.event;
  }
  re2.debounce = I2;
  function E(d, o2 = 0, c) {
    return re2.debounce(d, (l2, f) => l2 ? (l2.push(f), l2) : [f], o2, void 0, true, void 0, c);
  }
  re2.accumulate = E;
  function S2(d, o2 = (l2, f) => l2 === f, c) {
    let l2 = true, f;
    return a(d, (b2) => {
      let g2 = l2 || !o2(b2, f);
      return l2 = false, f = b2, g2;
    }, c);
  }
  re2.latch = S2;
  function D3(d, o2, c) {
    return [re2.filter(d, o2, c), re2.filter(d, (l2) => !o2(l2), c)];
  }
  re2.split = D3;
  function x(d, o2 = false, c = [], l2) {
    let f = c.slice(), b2 = d((R) => {
      f ? f.push(R) : w2.fire(R);
    });
    l2 && l2.add(b2);
    let g2 = () => {
      f == null ? void 0 : f.forEach((R) => w2.fire(R)), f = null;
    }, w2 = new C$3({ onWillAddFirstListener() {
      b2 || (b2 = d((R) => w2.fire(R)), l2 && l2.add(b2));
    }, onDidAddFirstListener() {
      f && (o2 ? setTimeout(g2) : g2());
    }, onDidRemoveLastListener() {
      b2 && b2.dispose(), b2 = null;
    } });
    return l2 && l2.add(w2), w2.event;
  }
  re2.buffer = x;
  function J2(d, o2) {
    return (l2, f, b2) => {
      let g2 = o2(new z2());
      return d(function(w2) {
        let R = g2.evaluate(w2);
        R !== q2 && l2.call(f, R);
      }, void 0, b2);
    };
  }
  re2.chain = J2;
  let q2 = Symbol("HaltChainable");
  class z2 {
    constructor() {
      this.steps = [];
    }
    map(o2) {
      return this.steps.push(o2), this;
    }
    forEach(o2) {
      return this.steps.push((c) => (o2(c), c)), this;
    }
    filter(o2) {
      return this.steps.push((c) => o2(c) ? c : q2), this;
    }
    reduce(o2, c) {
      let l2 = c;
      return this.steps.push((f) => (l2 = o2(l2, f), l2)), this;
    }
    latch(o2 = (c, l2) => c === l2) {
      let c = true, l2;
      return this.steps.push((f) => {
        let b2 = c || !o2(f, l2);
        return c = false, l2 = f, b2 ? f : q2;
      }), this;
    }
    evaluate(o2) {
      for (let c of this.steps) if (o2 = c(o2), o2 === q2) break;
      return o2;
    }
  }
  function m2(d, o2, c = (l2) => l2) {
    let l2 = (...w2) => g2.fire(c(...w2)), f = () => d.on(o2, l2), b2 = () => d.removeListener(o2, l2), g2 = new C$3({ onWillAddFirstListener: f, onDidRemoveLastListener: b2 });
    return g2.event;
  }
  re2.fromNodeEventEmitter = m2;
  function _3(d, o2, c = (l2) => l2) {
    let l2 = (...w2) => g2.fire(c(...w2)), f = () => d.addEventListener(o2, l2), b2 = () => d.removeEventListener(o2, l2), g2 = new C$3({ onWillAddFirstListener: f, onDidRemoveLastListener: b2 });
    return g2.event;
  }
  re2.fromDOMEventEmitter = _3;
  function y(d) {
    return new Promise((o2) => n(d)(o2));
  }
  re2.toPromise = y;
  function L3(d) {
    let o2 = new C$3();
    return d.then((c) => {
      o2.fire(c);
    }, () => {
      o2.fire(void 0);
    }).finally(() => {
      o2.dispose();
    }), o2.event;
  }
  re2.fromPromise = L3;
  function X2(d, o2) {
    return d((c) => o2.fire(c));
  }
  re2.forward = X2;
  function Se2(d, o2, c) {
    return o2(c), d((l2) => o2(l2));
  }
  re2.runAndSubscribe = Se2;
  class ct2 {
    constructor(o2, c) {
      this._observable = o2;
      this._counter = 0;
      this._hasChanged = false;
      let l2 = { onWillAddFirstListener: () => {
        o2.addObserver(this);
      }, onDidRemoveLastListener: () => {
        o2.removeObserver(this);
      } };
      this.emitter = new C$3(l2), c && c.add(this.emitter);
    }
    beginUpdate(o2) {
      this._counter++;
    }
    handlePossibleChange(o2) {
    }
    handleChange(o2, c) {
      this._hasChanged = true;
    }
    endUpdate(o2) {
      this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
    }
  }
  function zt3(d, o2) {
    return new ct2(d, o2).emitter.event;
  }
  re2.fromObservable = zt3;
  function Ut2(d) {
    return (o2, c, l2) => {
      let f = 0, b2 = false, g2 = { beginUpdate() {
        f++;
      }, endUpdate() {
        f--, f === 0 && (d.reportChanges(), b2 && (b2 = false, o2.call(c)));
      }, handlePossibleChange() {
      }, handleChange() {
        b2 = true;
      } };
      d.addObserver(g2), d.reportChanges();
      let w2 = { dispose() {
        d.removeObserver(g2);
      } };
      return l2 instanceof H$3 ? l2.add(w2) : Array.isArray(l2) && l2.push(w2), w2;
    };
  }
  re2.fromObservableLight = Ut2;
})(ie$2 || (ie$2 = {}));
var B$2 = class B {
  constructor(e) {
    this.listenerCount = 0;
    this.invocationCount = 0;
    this.elapsedOverall = 0;
    this.durations = [];
    this.name = `${e}_${B._idPool++}`, B.all.add(this);
  }
  start(e) {
    this._stopWatch = new Te$3(), this.listenerCount = e;
  }
  stop() {
    if (this._stopWatch) {
      let e = this._stopWatch.elapsed();
      this.durations.push(e), this.elapsedOverall += e, this.invocationCount += 1, this._stopWatch = void 0;
    }
  }
};
B$2.all = /* @__PURE__ */ new Set(), B$2._idPool = 0;
var Oe$1 = B$2, nt$2 = -1;
var be$3 = class be {
  constructor(e, t, n = (be._idPool++).toString(16).padStart(3, "0")) {
    this._errorHandler = e;
    this.threshold = t;
    this.name = n;
    this._warnCountdown = 0;
  }
  dispose() {
    var _a2;
    (_a2 = this._stacks) == null ? void 0 : _a2.clear();
  }
  check(e, t) {
    let n = this.threshold;
    if (n <= 0 || t < n) return;
    this._stacks || (this._stacks = /* @__PURE__ */ new Map());
    let i8 = this._stacks.get(e.value) || 0;
    if (this._stacks.set(e.value, i8 + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
      this._warnCountdown = n * 0.5;
      let [s15, a] = this.getMostFrequentStack(), h2 = `[${this.name}] potential listener LEAK detected, having ${t} listeners already. MOST frequent listener (${a}):`;
      console.warn(h2), console.warn(s15);
      let u = new Me$2(h2, s15);
      this._errorHandler(u);
    }
    return () => {
      let s15 = this._stacks.get(e.value) || 0;
      this._stacks.set(e.value, s15 - 1);
    };
  }
  getMostFrequentStack() {
    if (!this._stacks) return;
    let e, t = 0;
    for (let [n, i8] of this._stacks) (!e || t < i8) && (e = [n, i8], t = i8);
    return e;
  }
};
be$3._idPool = 1;
var Ae$3 = be$3, ne$2 = class r3 {
  constructor(e) {
    this.value = e;
  }
  static create() {
    let e = new Error();
    return new r3(e.stack ?? "");
  }
  print() {
    console.warn(this.value.split(`
`).slice(2).join(`
`));
  }
}, Me$2 = class Me extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerLeakError", this.stack = t;
  }
}, Fe$2 = class Fe extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerRefusalError", this.stack = t;
  }
}, xt$3 = 0, G$2 = class G {
  constructor(e) {
    this.value = e;
    this.id = xt$3++;
  }
}, It$2 = 2, ve$2;
var C$3 = class C {
  constructor(e) {
    var _a2, _b2, _c3, _d2;
    this._size = 0;
    this._options = e, this._leakageMon = ((_a2 = this._options) == null ? void 0 : _a2.leakWarningThreshold) ? new Ae$3((e == null ? void 0 : e.onListenerError) ?? le$1, ((_b2 = this._options) == null ? void 0 : _b2.leakWarningThreshold) ?? nt$2) : void 0, this._perfMon = ((_c3 = this._options) == null ? void 0 : _c3._profName) ? new Oe$1(this._options._profName) : void 0, this._deliveryQueue = (_d2 = this._options) == null ? void 0 : _d2.deliveryQueue;
  }
  dispose() {
    var _a2, _b2, _c3, _d2;
    if (!this._disposed) {
      if (this._disposed = true, ((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) === this && this._deliveryQueue.reset(), this._listeners) {
        this._listeners = void 0, this._size = 0;
      }
      (_c3 = (_b2 = this._options) == null ? void 0 : _b2.onDidRemoveLastListener) == null ? void 0 : _c3.call(_b2), (_d2 = this._leakageMon) == null ? void 0 : _d2.dispose();
    }
  }
  get event() {
    return this._event ?? (this._event = (e, t, n) => {
      var _a2, _b2, _c3, _d2, _e4;
      if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
        let u = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
        console.warn(u);
        let p = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], T = new Fe$2(`${u}. HINT: Stack shows most frequent listener (${p[1]}-times)`, p[0]);
        return (((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || le$1)(T), k$2.None;
      }
      if (this._disposed) return k$2.None;
      t && (e = e.bind(t));
      let i8 = new G$2(e), s15;
      this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (i8.stack = ne$2.create(), s15 = this._leakageMon.check(i8.stack, this._size + 1)), this._listeners ? this._listeners instanceof G$2 ? (this._deliveryQueue ?? (this._deliveryQueue = new Ne$1()), this._listeners = [this._listeners, i8]) : this._listeners.push(i8) : ((_c3 = (_b2 = this._options) == null ? void 0 : _b2.onWillAddFirstListener) == null ? void 0 : _c3.call(_b2, this), this._listeners = i8, (_e4 = (_d2 = this._options) == null ? void 0 : _d2.onDidAddFirstListener) == null ? void 0 : _e4.call(_d2, this)), this._size++;
      let h2 = A$1(() => {
        s15 == null ? void 0 : s15(), this._removeListener(i8);
      });
      if (n instanceof H$3 ? n.add(h2) : Array.isArray(n) && n.push(h2), ve$2) ;
      return h2;
    }), this._event;
  }
  _removeListener(e) {
    var _a2, _b2, _c3, _d2;
    if ((_b2 = (_a2 = this._options) == null ? void 0 : _a2.onWillRemoveListener) == null ? void 0 : _b2.call(_a2, this), !this._listeners) return;
    if (this._size === 1) {
      this._listeners = void 0, (_d2 = (_c3 = this._options) == null ? void 0 : _c3.onDidRemoveLastListener) == null ? void 0 : _d2.call(_c3, this), this._size = 0;
      return;
    }
    let t = this._listeners, n = t.indexOf(e);
    if (n === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
    this._size--, t[n] = void 0;
    let i8 = this._deliveryQueue.current === this;
    if (this._size * It$2 <= t.length) {
      let s15 = 0;
      for (let a = 0; a < t.length; a++) t[a] ? t[s15++] = t[a] : i8 && (this._deliveryQueue.end--, s15 < this._deliveryQueue.i && this._deliveryQueue.i--);
      t.length = s15;
    }
  }
  _deliver(e, t) {
    var _a2;
    if (!e) return;
    let n = ((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || le$1;
    if (!n) {
      e.value(t);
      return;
    }
    try {
      e.value(t);
    } catch (i8) {
      n(i8);
    }
  }
  _deliverQueue(e) {
    let t = e.current._listeners;
    for (; e.i < e.end; ) this._deliver(t[e.i++], e.value);
    e.reset();
  }
  fire(e) {
    var _a2, _b2, _c3, _d2;
    if (((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) && (this._deliverQueue(this._deliveryQueue), (_b2 = this._perfMon) == null ? void 0 : _b2.stop()), (_c3 = this._perfMon) == null ? void 0 : _c3.start(this._size), this._listeners) if (this._listeners instanceof G$2) this._deliver(this._listeners, e);
    else {
      let t = this._deliveryQueue;
      t.enqueue(this, e, this._listeners.length), this._deliverQueue(t);
    }
    (_d2 = this._perfMon) == null ? void 0 : _d2.stop();
  }
  hasListeners() {
    return this._size > 0;
  }
};
var Ne$1 = class Ne {
  constructor() {
    this.i = -1;
    this.end = 0;
  }
  enqueue(e, t, n) {
    this.i = 0, this.end = n, this.current = e, this.value = t;
  }
  reset() {
    this.i = this.end, this.current = void 0, this.value = void 0;
  }
};
var it$2 = Object.freeze(function(r8, e) {
  let t = setTimeout(r8.bind(e), 0);
  return { dispose() {
    clearTimeout(t);
  } };
}), Et$1;
((n) => {
  function r8(i8) {
    return i8 === n.None || i8 === n.Cancelled || i8 instanceof We$3 ? true : !i8 || typeof i8 != "object" ? false : typeof i8.isCancellationRequested == "boolean" && typeof i8.onCancellationRequested == "function";
  }
  n.isCancellationToken = r8, n.None = Object.freeze({ isCancellationRequested: false, onCancellationRequested: ie$2.None }), n.Cancelled = Object.freeze({ isCancellationRequested: true, onCancellationRequested: it$2 });
})(Et$1 || (Et$1 = {}));
var We$3 = class We {
  constructor() {
    this._isCancelled = false;
    this._emitter = null;
  }
  cancel() {
    this._isCancelled || (this._isCancelled = true, this._emitter && (this._emitter.fire(void 0), this.dispose()));
  }
  get isCancellationRequested() {
    return this._isCancelled;
  }
  get onCancellationRequested() {
    return this._isCancelled ? it$2 : (this._emitter || (this._emitter = new C$3()), this._emitter.event);
  }
  dispose() {
    this._emitter && (this._emitter.dispose(), this._emitter = null);
  }
};
var Y$3 = "en", ge$3 = false, _e$2, ye$3 = Y$3, rt$2 = Y$3, Lt$2, N$1, W = globalThis, O$1;
typeof W.vscode < "u" && typeof W.vscode.process < "u" ? O$1 = W.vscode.process : typeof process < "u" && typeof ((_a = process == null ? void 0 : process.versions) == null ? void 0 : _a.node) == "string" && (O$1 = process);
var ot$3 = typeof ((_b = O$1 == null ? void 0 : O$1.versions) == null ? void 0 : _b.electron) == "string", Ot$2 = ot$3 && (O$1 == null ? void 0 : O$1.type) === "renderer";
if (typeof O$1 == "object") {
  O$1.platform === "win32", O$1.platform === "darwin", ge$3 = O$1.platform === "linux", ge$3 && !!O$1.env.SNAP && !!O$1.env.SNAP_REVISION, !!O$1.env.CI || !!O$1.env.BUILD_ARTIFACTSTAGINGDIRECTORY, _e$2 = Y$3, ye$3 = Y$3;
  let r8 = O$1.env.VSCODE_NLS_CONFIG;
  if (r8) try {
    let e = JSON.parse(r8);
    _e$2 = e.userLocale, rt$2 = e.osLocale, ye$3 = e.resolvedLanguage || Y$3, Lt$2 = (_c2 = e.languagePack) == null ? void 0 : _c2.translationsConfigFile;
  } catch {
  }
} else typeof navigator == "object" && !Ot$2 ? (N$1 = navigator.userAgent, N$1.indexOf("Windows") >= 0, N$1.indexOf("Macintosh") >= 0, (N$1.indexOf("Macintosh") >= 0 || N$1.indexOf("iPad") >= 0 || N$1.indexOf("iPhone") >= 0) && !!navigator.maxTouchPoints && navigator.maxTouchPoints > 0, ge$3 = N$1.indexOf("Linux") >= 0, (N$1 == null ? void 0 : N$1.indexOf("Mobi")) >= 0, ye$3 = globalThis._VSCODE_NLS_LANGUAGE || Y$3, _e$2 = navigator.language.toLowerCase(), rt$2 = _e$2) : console.error("Unable to resolve platform.");
var M$2 = N$1, j$2 = ye$3, Mt$2;
((n) => {
  function r8() {
    return j$2;
  }
  n.value = r8;
  function e() {
    return j$2.length === 2 ? j$2 === "en" : j$2.length >= 3 ? j$2[0] === "e" && j$2[1] === "n" && j$2[2] === "-" : false;
  }
  n.isDefaultVariant = e;
  function t() {
    return j$2 === "en";
  }
  n.isDefault = t;
})(Mt$2 || (Mt$2 = {}));
var Ft$1 = typeof W.postMessage == "function" && !W.importScripts;
(() => {
  if (Ft$1) {
    let r8 = [];
    W.addEventListener("message", (t) => {
      if (t.data && t.data.vscodeScheduleAsyncWork) for (let n = 0, i8 = r8.length; n < i8; n++) {
        let s15 = r8[n];
        if (s15.id === t.data.vscodeScheduleAsyncWork) {
          r8.splice(n, 1), s15.callback();
          return;
        }
      }
    });
    let e = 0;
    return (t) => {
      let n = ++e;
      r8.push({ id: n, callback: t }), W.postMessage({ vscodeScheduleAsyncWork: n }, "*");
    };
  }
  return (r8) => setTimeout(r8);
})();
var Nt$2 = !!(M$2 && M$2.indexOf("Chrome") >= 0);
!!(M$2 && M$2.indexOf("Firefox") >= 0);
!!(!Nt$2 && M$2 && M$2.indexOf("Safari") >= 0);
!!(M$2 && M$2.indexOf("Edg/") >= 0);
!!(M$2 && M$2.indexOf("Android") >= 0);
function xe$2(r8, e = 0, t) {
  let n = setTimeout(() => {
    r8();
  }, e), i8 = A$1(() => {
    clearTimeout(n);
  });
  return i8;
}
var qt$1;
((t) => {
  async function r8(n) {
    let i8, s15 = await Promise.all(n.map((a) => a.then((h2) => h2, (h2) => {
      i8 || (i8 = h2);
    })));
    if (typeof i8 < "u") throw i8;
    return s15;
  }
  t.settled = r8;
  function e(n) {
    return new Promise(async (i8, s15) => {
      try {
        await n(i8, s15);
      } catch (a) {
        s15(a);
      }
    });
  }
  t.withAsyncBody = e;
})(qt$1 || (qt$1 = {}));
var P = class P2 {
  static fromArray(e) {
    return new P2((t) => {
      t.emitMany(e);
    });
  }
  static fromPromise(e) {
    return new P2(async (t) => {
      t.emitMany(await e);
    });
  }
  static fromPromises(e) {
    return new P2(async (t) => {
      await Promise.all(e.map(async (n) => t.emitOne(await n)));
    });
  }
  static merge(e) {
    return new P2(async (t) => {
      await Promise.all(e.map(async (n) => {
        for await (let i8 of n) t.emitOne(i8);
      }));
    });
  }
  constructor(e, t) {
    this._state = 0, this._results = [], this._error = null, this._onReturn = t, this._onStateChanged = new C$3(), queueMicrotask(async () => {
      let n = { emitOne: (i8) => this.emitOne(i8), emitMany: (i8) => this.emitMany(i8), reject: (i8) => this.reject(i8) };
      try {
        await Promise.resolve(e(n)), this.resolve();
      } catch (i8) {
        this.reject(i8);
      } finally {
        n.emitOne = void 0, n.emitMany = void 0, n.reject = void 0;
      }
    });
  }
  [Symbol.asyncIterator]() {
    let e = 0;
    return { next: async () => {
      do {
        if (this._state === 2) throw this._error;
        if (e < this._results.length) return { done: false, value: this._results[e++] };
        if (this._state === 1) return { done: true, value: void 0 };
        await ie$2.toPromise(this._onStateChanged.event);
      } while (true);
    }, return: async () => {
      var _a2;
      return (_a2 = this._onReturn) == null ? void 0 : _a2.call(this), { done: true, value: void 0 };
    } };
  }
  static map(e, t) {
    return new P2(async (n) => {
      for await (let i8 of e) n.emitOne(t(i8));
    });
  }
  map(e) {
    return P2.map(this, e);
  }
  static filter(e, t) {
    return new P2(async (n) => {
      for await (let i8 of e) t(i8) && n.emitOne(i8);
    });
  }
  filter(e) {
    return P2.filter(this, e);
  }
  static coalesce(e) {
    return P2.filter(e, (t) => !!t);
  }
  coalesce() {
    return P2.coalesce(this);
  }
  static async toPromise(e) {
    let t = [];
    for await (let n of e) t.push(n);
    return t;
  }
  toPromise() {
    return P2.toPromise(this);
  }
  emitOne(e) {
    this._state === 0 && (this._results.push(e), this._onStateChanged.fire());
  }
  emitMany(e) {
    this._state === 0 && (this._results = this._results.concat(e), this._onStateChanged.fire());
  }
  resolve() {
    this._state === 0 && (this._state = 1, this._onStateChanged.fire());
  }
  reject(e) {
    this._state === 0 && (this._state = 2, this._error = e, this._onStateChanged.fire());
  }
};
P.EMPTY = P.fromArray([]);
var Ie$2 = class Ie extends k$2 {
  constructor(t) {
    super();
    this._terminal = t;
    this._linesCacheTimeout = this._register(new F$2());
    this._linesCacheDisposables = this._register(new F$2());
    this._register(A$1(() => this._destroyLinesCache()));
  }
  initLinesCache() {
    this._linesCache || (this._linesCache = new Array(this._terminal.buffer.active.length), this._linesCacheDisposables.value = me$2(this._terminal.onLineFeed(() => this._destroyLinesCache()), this._terminal.onCursorMove(() => this._destroyLinesCache()), this._terminal.onResize(() => this._destroyLinesCache()))), this._linesCacheTimeout.value = xe$2(() => this._destroyLinesCache(), 15e3);
  }
  _destroyLinesCache() {
    this._linesCache = void 0, this._linesCacheDisposables.clear(), this._linesCacheTimeout.clear();
  }
  getLineFromCache(t) {
    var _a2;
    return (_a2 = this._linesCache) == null ? void 0 : _a2[t];
  }
  setLineInCache(t, n) {
    this._linesCache && (this._linesCache[t] = n);
  }
  translateBufferLineToStringWithWrap(t, n) {
    var _a2;
    let i8 = [], s15 = [0], a = this._terminal.buffer.active.getLine(t);
    for (; a; ) {
      let h2 = this._terminal.buffer.active.getLine(t + 1), u = h2 ? h2.isWrapped : false, p = a.translateToString(!u && n);
      if (u && h2) {
        let T = a.getCell(a.length - 1);
        T && T.getCode() === 0 && T.getWidth() === 1 && ((_a2 = h2.getCell(0)) == null ? void 0 : _a2.getWidth()) === 2 && (p = p.slice(0, -1));
      }
      if (i8.push(p), u) s15.push(s15[s15.length - 1] + p.length);
      else break;
      t++, a = h2;
    }
    return [i8.join(""), s15];
  }
};
var De$3 = class De {
  get cachedSearchTerm() {
    return this._cachedSearchTerm;
  }
  set cachedSearchTerm(e) {
    this._cachedSearchTerm = e;
  }
  get lastSearchOptions() {
    return this._lastSearchOptions;
  }
  set lastSearchOptions(e) {
    this._lastSearchOptions = e;
  }
  isValidSearchTerm(e) {
    return !!(e && e.length > 0);
  }
  didOptionsChange(e) {
    return this._lastSearchOptions ? e ? this._lastSearchOptions.caseSensitive !== e.caseSensitive || this._lastSearchOptions.regex !== e.regex || this._lastSearchOptions.wholeWord !== e.wholeWord : false : true;
  }
  shouldUpdateHighlighting(e, t) {
    return (t == null ? void 0 : t.decorations) ? this._cachedSearchTerm === void 0 || e !== this._cachedSearchTerm || this.didOptionsChange(t) : false;
  }
  clearCachedTerm() {
    this._cachedSearchTerm = void 0;
  }
  reset() {
    this._cachedSearchTerm = void 0, this._lastSearchOptions = void 0;
  }
};
var Ee$3 = class Ee {
  constructor(e, t) {
    this._terminal = e;
    this._lineCache = t;
  }
  find(e, t, n, i8) {
    if (!e || e.length === 0) {
      this._terminal.clearSelection();
      return;
    }
    if (n > this._terminal.cols) throw new Error(`Invalid col: ${n} to search in terminal of ${this._terminal.cols} cols`);
    this._lineCache.initLinesCache();
    let s15 = { startRow: t, startCol: n }, a = this._findInLine(e, s15, i8);
    if (!a) for (let h2 = t + 1; h2 < this._terminal.buffer.active.baseY + this._terminal.rows && (s15.startRow = h2, s15.startCol = 0, a = this._findInLine(e, s15, i8), !a); h2++) ;
    return a;
  }
  findNextWithSelection(e, t, n) {
    if (!e || e.length === 0) {
      this._terminal.clearSelection();
      return;
    }
    let i8 = this._terminal.getSelectionPosition();
    this._terminal.clearSelection();
    let s15 = 0, a = 0;
    i8 && (n === e ? (s15 = i8.end.x, a = i8.end.y) : (s15 = i8.start.x, a = i8.start.y)), this._lineCache.initLinesCache();
    let h2 = { startRow: a, startCol: s15 }, u = this._findInLine(e, h2, t);
    if (!u) for (let p = a + 1; p < this._terminal.buffer.active.baseY + this._terminal.rows && (h2.startRow = p, h2.startCol = 0, u = this._findInLine(e, h2, t), !u); p++) ;
    if (!u && a !== 0) for (let p = 0; p < a && (h2.startRow = p, h2.startCol = 0, u = this._findInLine(e, h2, t), !u); p++) ;
    return !u && i8 && (h2.startRow = i8.start.y, h2.startCol = 0, u = this._findInLine(e, h2, t)), u;
  }
  findPreviousWithSelection(e, t, n) {
    if (!e || e.length === 0) {
      this._terminal.clearSelection();
      return;
    }
    let i8 = this._terminal.getSelectionPosition();
    this._terminal.clearSelection();
    let s15 = this._terminal.buffer.active.baseY + this._terminal.rows - 1, a = this._terminal.cols, h2 = true;
    this._lineCache.initLinesCache();
    let u = { startRow: s15, startCol: a }, p;
    if (i8 && (u.startRow = s15 = i8.start.y, u.startCol = a = i8.start.x, n !== e && (p = this._findInLine(e, u, t, false), p || (u.startRow = s15 = i8.end.y, u.startCol = a = i8.end.x))), p || (p = this._findInLine(e, u, t, h2)), !p) {
      u.startCol = Math.max(u.startCol, this._terminal.cols);
      for (let T = s15 - 1; T >= 0 && (u.startRow = T, p = this._findInLine(e, u, t, h2), !p); T--) ;
    }
    if (!p && s15 !== this._terminal.buffer.active.baseY + this._terminal.rows - 1) for (let T = this._terminal.buffer.active.baseY + this._terminal.rows - 1; T >= s15 && (u.startRow = T, p = this._findInLine(e, u, t, h2), !p); T--) ;
    return p;
  }
  _isWholeWord(e, t, n) {
    return (e === 0 || " ~!@#$%^&*()+`-=[]{}|\\;:\"',./<>?".includes(t[e - 1])) && (e + n.length === t.length || " ~!@#$%^&*()+`-=[]{}|\\;:\"',./<>?".includes(t[e + n.length]));
  }
  _findInLine(e, t, n = {}, i8 = false) {
    var _a2;
    let s15 = t.startRow, a = t.startCol;
    if ((_a2 = this._terminal.buffer.active.getLine(s15)) == null ? void 0 : _a2.isWrapped) {
      if (i8) {
        t.startCol += this._terminal.cols;
        return;
      }
      return t.startRow--, t.startCol += this._terminal.cols, this._findInLine(e, t, n);
    }
    let u = this._lineCache.getLineFromCache(s15);
    u || (u = this._lineCache.translateBufferLineToStringWithWrap(s15, true), this._lineCache.setLineInCache(s15, u));
    let [p, T] = u, v3 = this._bufferColsToStringOffset(s15, a), I2 = e, E = p;
    n.regex || (I2 = n.caseSensitive ? e : e.toLowerCase(), E = n.caseSensitive ? p : p.toLowerCase());
    let S2 = -1;
    if (n.regex) {
      let D3 = RegExp(I2, n.caseSensitive ? "g" : "gi"), x;
      if (i8) for (; x = D3.exec(E.slice(0, v3)); ) S2 = D3.lastIndex - x[0].length, e = x[0], D3.lastIndex -= e.length - 1;
      else x = D3.exec(E.slice(v3)), x && x[0].length > 0 && (S2 = v3 + (D3.lastIndex - x[0].length), e = x[0]);
    } else i8 ? v3 - I2.length >= 0 && (S2 = E.lastIndexOf(I2, v3 - I2.length)) : S2 = E.indexOf(I2, v3);
    if (S2 >= 0) {
      if (n.wholeWord && !this._isWholeWord(S2, E, e)) return;
      let D3 = 0;
      for (; D3 < T.length - 1 && S2 >= T[D3 + 1]; ) D3++;
      let x = D3;
      for (; x < T.length - 1 && S2 + e.length >= T[x + 1]; ) x++;
      let J2 = S2 - T[D3], q2 = S2 + e.length - T[x], z2 = this._stringLengthToBufferSize(s15 + D3, J2), _3 = this._stringLengthToBufferSize(s15 + x, q2) - z2 + this._terminal.cols * (x - D3);
      return { term: e, col: z2, row: s15 + D3, size: _3 };
    }
  }
  _stringLengthToBufferSize(e, t) {
    let n = this._terminal.buffer.active.getLine(e);
    if (!n) return 0;
    for (let i8 = 0; i8 < t; i8++) {
      let s15 = n.getCell(i8);
      if (!s15) break;
      let a = s15.getChars();
      a.length > 1 && (t -= a.length - 1);
      let h2 = n.getCell(i8 + 1);
      h2 && h2.getWidth() === 0 && t++;
    }
    return t;
  }
  _bufferColsToStringOffset(e, t) {
    let n = e, i8 = 0, s15 = this._terminal.buffer.active.getLine(n);
    for (; t > 0 && s15; ) {
      for (let a = 0; a < t && a < this._terminal.cols; a++) {
        let h2 = s15.getCell(a);
        if (!h2) break;
        h2.getWidth() && (i8 += h2.getCode() === 0 ? 1 : h2.getChars().length);
      }
      if (n++, s15 = this._terminal.buffer.active.getLine(n), s15 && !s15.isWrapped) break;
      t -= this._terminal.cols;
    }
    return i8;
  }
};
var we$1 = class we extends k$2 {
  constructor(t) {
    super();
    this._terminal = t;
    this._highlightDecorations = [];
    this._highlightedLines = /* @__PURE__ */ new Set();
    this._register(A$1(() => this.clearHighlightDecorations()));
  }
  createHighlightDecorations(t, n) {
    this.clearHighlightDecorations();
    for (let i8 of t) {
      let s15 = this._createResultDecorations(i8, n, false);
      if (s15) for (let a of s15) this._storeDecoration(a, i8);
    }
  }
  createActiveDecoration(t, n) {
    let i8 = this._createResultDecorations(t, n, true);
    if (i8) return { decorations: i8, match: t, dispose() {
      Q$2(i8);
    } };
  }
  clearHighlightDecorations() {
    Q$2(this._highlightDecorations), this._highlightDecorations = [], this._highlightedLines.clear();
  }
  _storeDecoration(t, n) {
    this._highlightedLines.add(t.marker.line), this._highlightDecorations.push({ decoration: t, match: n, dispose() {
      t.dispose();
    } });
  }
  _applyStyles(t, n, i8) {
    t.classList.contains("xterm-find-result-decoration") || (t.classList.add("xterm-find-result-decoration"), n && (t.style.outline = `1px solid ${n}`)), i8 && t.classList.add("xterm-find-active-result-decoration");
  }
  _createResultDecorations(t, n, i8) {
    let s15 = [], a = t.col, h2 = t.size, u = -this._terminal.buffer.active.baseY - this._terminal.buffer.active.cursorY + t.row;
    for (; h2 > 0; ) {
      let T = Math.min(this._terminal.cols - a, h2);
      s15.push([u, a, T]), a = 0, h2 -= T, u++;
    }
    let p = [];
    for (let T of s15) {
      let v3 = this._terminal.registerMarker(T[0]), I2 = this._terminal.registerDecoration({ marker: v3, x: T[1], width: T[2], backgroundColor: i8 ? n.activeMatchBackground : n.matchBackground, overviewRulerOptions: this._highlightedLines.has(v3.line) ? void 0 : { color: i8 ? n.activeMatchColorOverviewRuler : n.matchOverviewRuler, position: "center" } });
      if (I2) {
        let E = [];
        E.push(v3), E.push(I2.onRender((S2) => this._applyStyles(S2, i8 ? n.activeMatchBorder : n.matchBorder, false))), E.push(I2.onDispose(() => Q$2(E))), p.push(I2);
      }
    }
    return p.length === 0 ? void 0 : p;
  }
};
var ke$1 = class ke extends k$2 {
  constructor() {
    super(...arguments);
    this._searchResults = [];
    this._onDidChangeResults = this._register(new C$3());
  }
  get onDidChangeResults() {
    return this._onDidChangeResults.event;
  }
  get searchResults() {
    return this._searchResults;
  }
  get selectedDecoration() {
    return this._selectedDecoration;
  }
  set selectedDecoration(t) {
    this._selectedDecoration = t;
  }
  updateResults(t, n) {
    this._searchResults = t.slice(0, n);
  }
  clearResults() {
    this._searchResults = [];
  }
  clearSelectedDecoration() {
    this._selectedDecoration && (this._selectedDecoration.dispose(), this._selectedDecoration = void 0);
  }
  findResultIndex(t) {
    for (let n = 0; n < this._searchResults.length; n++) {
      let i8 = this._searchResults[n];
      if (i8.row === t.row && i8.col === t.col && i8.size === t.size) return n;
    }
    return -1;
  }
  fireResultsChanged(t) {
    if (!t) return;
    let n = -1;
    this._selectedDecoration && (n = this.findResultIndex(this._selectedDecoration.match)), this._onDidChangeResults.fire({ resultIndex: n, resultCount: this._searchResults.length });
  }
  reset() {
    this.clearSelectedDecoration(), this.clearResults();
  }
};
var ut$1 = class ut extends k$2 {
  constructor(t) {
    super();
    this._highlightTimeout = this._register(new F$2());
    this._lineCache = this._register(new F$2());
    this._state = new De$3();
    this._resultTracker = this._register(new ke$1());
    this._highlightLimit = (t == null ? void 0 : t.highlightLimit) ?? 1e3;
  }
  get onDidChangeResults() {
    return this._resultTracker.onDidChangeResults;
  }
  activate(t) {
    this._terminal = t, this._lineCache.value = new Ie$2(t), this._engine = new Ee$3(t, this._lineCache.value), this._decorationManager = new we$1(t), this._register(this._terminal.onWriteParsed(() => this._updateMatches())), this._register(this._terminal.onResize(() => this._updateMatches())), this._register(A$1(() => this.clearDecorations()));
  }
  _updateMatches() {
    var _a2;
    this._highlightTimeout.clear(), this._state.cachedSearchTerm && ((_a2 = this._state.lastSearchOptions) == null ? void 0 : _a2.decorations) && (this._highlightTimeout.value = xe$2(() => {
      let t = this._state.cachedSearchTerm;
      this._state.clearCachedTerm(), this.findPrevious(t, { ...this._state.lastSearchOptions, incremental: true }, { noScroll: true });
    }, 200));
  }
  clearDecorations(t) {
    var _a2;
    this._resultTracker.clearSelectedDecoration(), (_a2 = this._decorationManager) == null ? void 0 : _a2.clearHighlightDecorations(), this._resultTracker.clearResults(), t || this._state.clearCachedTerm();
  }
  clearActiveDecoration() {
    this._resultTracker.clearSelectedDecoration();
  }
  findNext(t, n, i8) {
    if (!this._terminal || !this._engine) throw new Error("Cannot use addon until it has been loaded");
    this._state.lastSearchOptions = n, this._state.shouldUpdateHighlighting(t, n) && this._highlightAllMatches(t, n);
    let s15 = this._findNextAndSelect(t, n, i8);
    return this._fireResults(n), this._state.cachedSearchTerm = t, s15;
  }
  _highlightAllMatches(t, n) {
    if (!this._terminal || !this._engine || !this._decorationManager) throw new Error("Cannot use addon until it has been loaded");
    if (!this._state.isValidSearchTerm(t)) {
      this.clearDecorations();
      return;
    }
    this.clearDecorations(true);
    let i8 = [], s15, a = this._engine.find(t, 0, 0, n);
    for (; a && ((s15 == null ? void 0 : s15.row) !== a.row || (s15 == null ? void 0 : s15.col) !== a.col) && !(i8.length >= this._highlightLimit); ) s15 = a, i8.push(s15), a = this._engine.find(t, s15.col + s15.term.length >= this._terminal.cols ? s15.row + 1 : s15.row, s15.col + s15.term.length >= this._terminal.cols ? 0 : s15.col + 1, n);
    this._resultTracker.updateResults(i8, this._highlightLimit), n.decorations && this._decorationManager.createHighlightDecorations(i8, n.decorations);
  }
  _findNextAndSelect(t, n, i8) {
    if (!this._terminal || !this._engine) return false;
    if (!this._state.isValidSearchTerm(t)) return this._terminal.clearSelection(), this.clearDecorations(), false;
    let s15 = this._engine.findNextWithSelection(t, n, this._state.cachedSearchTerm);
    return this._selectResult(s15, n == null ? void 0 : n.decorations, i8 == null ? void 0 : i8.noScroll);
  }
  findPrevious(t, n, i8) {
    if (!this._terminal || !this._engine) throw new Error("Cannot use addon until it has been loaded");
    this._state.lastSearchOptions = n, this._state.shouldUpdateHighlighting(t, n) && this._highlightAllMatches(t, n);
    let s15 = this._findPreviousAndSelect(t, n, i8);
    return this._fireResults(n), this._state.cachedSearchTerm = t, s15;
  }
  _fireResults(t) {
    this._resultTracker.fireResultsChanged(!!(t == null ? void 0 : t.decorations));
  }
  _findPreviousAndSelect(t, n, i8) {
    if (!this._terminal || !this._engine) return false;
    if (!this._state.isValidSearchTerm(t)) return this._terminal.clearSelection(), this.clearDecorations(), false;
    let s15 = this._engine.findPreviousWithSelection(t, n, this._state.cachedSearchTerm);
    return this._selectResult(s15, n == null ? void 0 : n.decorations, i8 == null ? void 0 : i8.noScroll);
  }
  _selectResult(t, n, i8) {
    if (!this._terminal || !this._decorationManager) return false;
    if (this._resultTracker.clearSelectedDecoration(), !t) return this._terminal.clearSelection(), false;
    if (this._terminal.select(t.col, t.row, t.size), n) {
      let s15 = this._decorationManager.createActiveDecoration(t, n);
      s15 && (this._resultTracker.selectedDecoration = s15);
    }
    if (!i8 && (t.row >= this._terminal.buffer.active.viewportY + this._terminal.rows || t.row < this._terminal.buffer.active.viewportY)) {
      let s15 = t.row - this._terminal.buffer.active.viewportY;
      s15 -= Math.floor(this._terminal.rows / 2), this._terminal.scrollLines(s15);
    }
    return true;
  }
};
/**
 * Copyright (c) 2014-2024 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 */
var ue$1 = [[768, 879], [1155, 1158], [1160, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1539], [1552, 1557], [1611, 1630], [1648, 1648], [1750, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2305, 2306], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2388], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2672, 2673], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2883], [2893, 2893], [2902, 2902], [2946, 2946], [3008, 3008], [3021, 3021], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3393, 3395], [3405, 3405], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3769], [3771, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3984, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4146], [4150, 4151], [4153, 4153], [4184, 4185], [4448, 4607], [4959, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6157], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7616, 7626], [7678, 7679], [8203, 8207], [8234, 8238], [8288, 8291], [8298, 8303], [8400, 8431], [12330, 12335], [12441, 12442], [43014, 43014], [43019, 43019], [43045, 43046], [64286, 64286], [65024, 65039], [65056, 65059], [65279, 65279], [65529, 65531]], qe$2 = [[68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [917505, 917505], [917536, 917631], [917760, 917999]], A;
function He$1(r8, e) {
  let t = 0, n = e.length - 1, o2;
  if (r8 < e[0][0] || r8 > e[n][1]) return false;
  for (; n >= t; ) if (o2 = t + n >> 1, r8 > e[o2][1]) t = o2 + 1;
  else if (r8 < e[o2][0]) n = o2 - 1;
  else return true;
  return false;
}
var H$2 = class H {
  constructor() {
    this.version = "6";
    if (!A) {
      A = new Uint8Array(65536), A.fill(1), A[0] = 0, A.fill(0, 1, 32), A.fill(0, 127, 160), A.fill(2, 4352, 4448), A[9001] = 2, A[9002] = 2, A.fill(2, 11904, 42192), A[12351] = 1, A.fill(2, 44032, 55204), A.fill(2, 63744, 64256), A.fill(2, 65040, 65050), A.fill(2, 65072, 65136), A.fill(2, 65280, 65377), A.fill(2, 65504, 65511);
      for (let e = 0; e < ue$1.length; ++e) A.fill(0, ue$1[e][0], ue$1[e][1] + 1);
    }
  }
  wcwidth(e) {
    return e < 32 ? 0 : e < 127 ? 1 : e < 65536 ? A[e] : He$1(e, qe$2) ? 0 : e >= 131072 && e <= 196605 || e >= 196608 && e <= 262141 ? 2 : 1;
  }
  charProperties(e, t) {
    let n = this.wcwidth(e), o2 = n === 0 && t !== 0;
    if (o2) {
      let d = w$1.extractWidth(t);
      d === 0 ? o2 = false : d > n && (n = d);
    }
    return w$1.createPropertyValue(0, n, o2);
  }
};
var de$1 = class de {
  constructor() {
    this.listeners = [], this.unexpectedErrorHandler = function(e) {
      setTimeout(() => {
        throw e.stack ? J$2.isErrorNoTelemetry(e) ? new J$2(e.message + `

` + e.stack) : new Error(e.message + `

` + e.stack) : e;
      }, 0);
    };
  }
  addListener(e) {
    return this.listeners.push(e), () => {
      this._removeListener(e);
    };
  }
  emit(e) {
    this.listeners.forEach((t) => {
      t(e);
    });
  }
  _removeListener(e) {
    this.listeners.splice(this.listeners.indexOf(e), 1);
  }
  setUnexpectedErrorHandler(e) {
    this.unexpectedErrorHandler = e;
  }
  getUnexpectedErrorHandler() {
    return this.unexpectedErrorHandler;
  }
  onUnexpectedError(e) {
    this.unexpectedErrorHandler(e), this.emit(e);
  }
  onUnexpectedExternalError(e) {
    this.unexpectedErrorHandler(e);
  }
}, Ge$1 = new de$1();
function Y$2(r8) {
  Je$1(r8) || Ge$1.onUnexpectedError(r8);
}
var ce$1 = "Canceled";
function Je$1(r8) {
  return r8 instanceof G$1 ? true : r8 instanceof Error && r8.name === ce$1 && r8.message === ce$1;
}
var G$1 = class G2 extends Error {
  constructor() {
    super(ce$1), this.name = this.message;
  }
};
var J$2 = class r4 extends Error {
  constructor(e) {
    super(e), this.name = "CodeExpectedError";
  }
  static fromError(e) {
    if (e instanceof r4) return e;
    let t = new r4();
    return t.message = e.message, t.stack = e.stack, t;
  }
  static isErrorNoTelemetry(e) {
    return e.name === "CodeExpectedError";
  }
};
function pe$2(r8, e) {
  let t = this, n = false, o2;
  return function() {
    if (n) return o2;
    if (n = true, e) ;
    else o2 = r8.apply(t, arguments);
    return o2;
  };
}
var Be$1;
((E) => {
  function r8(p) {
    return p < 0;
  }
  E.isLessThan = r8;
  function e(p) {
    return p <= 0;
  }
  E.isLessThanOrEqual = e;
  function t(p) {
    return p > 0;
  }
  E.isGreaterThan = t;
  function n(p) {
    return p === 0;
  }
  E.isNeitherLessOrGreaterThan = n, E.greaterThan = 1, E.lessThan = -1, E.neitherLessOrGreaterThan = 0;
})(Be$1 || (Be$1 = {}));
var fe$2;
((le2) => {
  function r8(u) {
    return u && typeof u == "object" && typeof u[Symbol.iterator] == "function";
  }
  le2.is = r8;
  let e = Object.freeze([]);
  function t() {
    return e;
  }
  le2.empty = t;
  function* n(u) {
    yield u;
  }
  le2.single = n;
  function o2(u) {
    return r8(u) ? u : n(u);
  }
  le2.wrap = o2;
  function d(u) {
    return u || e;
  }
  le2.from = d;
  function* v3(u) {
    for (let f = u.length - 1; f >= 0; f--) yield u[f];
  }
  le2.reverse = v3;
  function E(u) {
    return !u || u[Symbol.iterator]().next().done === true;
  }
  le2.isEmpty = E;
  function p(u) {
    return u[Symbol.iterator]().next().value;
  }
  le2.first = p;
  function b2(u, f) {
    let m2 = 0;
    for (let g2 of u) if (f(g2, m2++)) return true;
    return false;
  }
  le2.some = b2;
  function D3(u, f) {
    for (let m2 of u) if (f(m2)) return m2;
  }
  le2.find = D3;
  function* T(u, f) {
    for (let m2 of u) f(m2) && (yield m2);
  }
  le2.filter = T;
  function* B4(u, f) {
    let m2 = 0;
    for (let g2 of u) yield f(g2, m2++);
  }
  le2.map = B4;
  function* L3(u, f) {
    let m2 = 0;
    for (let g2 of u) yield* f(g2, m2++);
  }
  le2.flatMap = L3;
  function* oe(...u) {
    for (let f of u) yield* f;
  }
  le2.concat = oe;
  function z2(u, f, m2) {
    let g2 = m2;
    for (let W2 of u) g2 = f(g2, W2);
    return g2;
  }
  le2.reduce = z2;
  function* k3(u, f, m2 = u.length) {
    for (f < 0 && (f += u.length), m2 < 0 ? m2 += u.length : m2 > u.length && (m2 = u.length); f < m2; f++) yield u[f];
  }
  le2.slice = k3;
  function ae2(u, f = Number.POSITIVE_INFINITY) {
    let m2 = [];
    if (f === 0) return [m2, u];
    let g2 = u[Symbol.iterator]();
    for (let W2 = 0; W2 < f; W2++) {
      let xe2 = g2.next();
      if (xe2.done) return [m2, le2.empty()];
      m2.push(xe2.value);
    }
    return [m2, { [Symbol.iterator]() {
      return g2;
    } }];
  }
  le2.consume = ae2;
  async function V2(u) {
    let f = [];
    for await (let m2 of u) f.push(m2);
    return Promise.resolve(f);
  }
  le2.asyncToArray = V2;
})(fe$2 || (fe$2 = {}));
function Te$2(r8) {
  return r8;
}
function he$2(r8, e) {
}
function Pe$1(r8) {
  if (fe$2.is(r8)) {
    let e = [];
    for (let t of r8) if (t) try {
      t.dispose();
    } catch (n) {
      e.push(n);
    }
    if (e.length === 1) throw e[0];
    if (e.length > 1) throw new AggregateError(e, "Encountered errors while disposing of store");
    return Array.isArray(r8) ? [] : r8;
  } else if (r8) return r8.dispose(), r8;
}
function Me$1(...r8) {
  let e = me$1(() => Pe$1(r8));
  return e;
}
function me$1(r8) {
  let e = Te$2({ dispose: pe$2(() => {
    r8();
  }) });
  return e;
}
var te$1 = class te {
  constructor() {
    this._toDispose = /* @__PURE__ */ new Set();
    this._isDisposed = false;
  }
  dispose() {
    this._isDisposed || (this._isDisposed = true, this.clear());
  }
  get isDisposed() {
    return this._isDisposed;
  }
  clear() {
    if (this._toDispose.size !== 0) try {
      Pe$1(this._toDispose);
    } finally {
      this._toDispose.clear();
    }
  }
  add(e) {
    if (!e) return e;
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._isDisposed ? te.DISABLE_DISPOSED_WARNING || console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack) : this._toDispose.add(e), e;
  }
  delete(e) {
    if (e) {
      if (e === this) throw new Error("Cannot dispose a disposable on itself!");
      this._toDispose.delete(e), e.dispose();
    }
  }
  deleteAndLeak(e) {
    e && this._toDispose.has(e) && (this._toDispose.delete(e), he$2());
  }
};
te$1.DISABLE_DISPOSED_WARNING = false;
var U$2 = te$1, _$1 = class _ {
  constructor() {
    this._store = new U$2();
    he$2(this._store);
  }
  dispose() {
    this._store.dispose();
  }
  _register(e) {
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._store.add(e);
  }
};
_$1.None = Object.freeze({ dispose() {
} });
var tt$1 = globalThis.performance && typeof globalThis.performance.now == "function", ne$1 = class r5 {
  static create(e) {
    return new r5(e);
  }
  constructor(e) {
    this._now = tt$1 && e === false ? Date.now : globalThis.performance.now.bind(globalThis.performance), this._startTime = this._now(), this._stopTime = -1;
  }
  stop() {
    this._stopTime = this._now();
  }
  reset() {
    this._startTime = this._now(), this._stopTime = -1;
  }
  elapsed() {
    return this._stopTime !== -1 ? this._stopTime - this._startTime : this._now() - this._startTime;
  }
};
var it$1;
((Q4) => {
  Q4.None = () => _$1.None;
  function t(l2, i8) {
    return B4(l2, () => {
    }, 0, void 0, true, void 0, i8);
  }
  Q4.defer = t;
  function n(l2) {
    return (i8, a = null, s15) => {
      let x = false, c;
      return c = l2((h2) => {
        if (!x) return c ? c.dispose() : x = true, i8.call(a, h2);
      }, null, s15), x && c.dispose(), c;
    };
  }
  Q4.once = n;
  function o2(l2, i8, a) {
    return D3((s15, x = null, c) => l2((h2) => s15.call(x, i8(h2)), null, c), a);
  }
  Q4.map = o2;
  function d(l2, i8, a) {
    return D3((s15, x = null, c) => l2((h2) => {
      i8(h2), s15.call(x, h2);
    }, null, c), a);
  }
  Q4.forEach = d;
  function v3(l2, i8, a) {
    return D3((s15, x = null, c) => l2((h2) => i8(h2) && s15.call(x, h2), null, c), a);
  }
  Q4.filter = v3;
  function E(l2) {
    return l2;
  }
  Q4.signal = E;
  function p(...l2) {
    return (i8, a = null, s15) => {
      let x = Me$1(...l2.map((c) => c((h2) => i8.call(a, h2))));
      return T(x, s15);
    };
  }
  Q4.any = p;
  function b2(l2, i8, a, s15) {
    let x = a;
    return o2(l2, (c) => (x = i8(x, c), x), s15);
  }
  Q4.reduce = b2;
  function D3(l2, i8) {
    let a, s15 = { onWillAddFirstListener() {
      a = l2(x.fire, x);
    }, onDidRemoveLastListener() {
      a == null ? void 0 : a.dispose();
    } };
    let x = new C$2(s15);
    return i8 == null ? void 0 : i8.add(x), x.event;
  }
  function T(l2, i8) {
    return i8 instanceof Array ? i8.push(l2) : i8 && i8.add(l2), l2;
  }
  function B4(l2, i8, a = 100, s15 = false, x = false, c, h2) {
    let F3, y, S2, $2 = 0, j2, Ce2 = { leakWarningThreshold: c, onWillAddFirstListener() {
      F3 = l2((Qe2) => {
        $2++, y = i8(y, Qe2), s15 && !S2 && (q2.fire(y), y = void 0), j2 = () => {
          let $e2 = y;
          y = void 0, S2 = void 0, (!s15 || $2 > 1) && q2.fire($e2), $2 = 0;
        }, typeof a == "number" ? (clearTimeout(S2), S2 = setTimeout(j2, a)) : S2 === void 0 && (S2 = 0, queueMicrotask(j2));
      });
    }, onWillRemoveListener() {
      x && $2 > 0 && (j2 == null ? void 0 : j2());
    }, onDidRemoveLastListener() {
      j2 = void 0, F3.dispose();
    } };
    let q2 = new C$2(Ce2);
    return h2 == null ? void 0 : h2.add(q2), q2.event;
  }
  Q4.debounce = B4;
  function L3(l2, i8 = 0, a) {
    return Q4.debounce(l2, (s15, x) => s15 ? (s15.push(x), s15) : [x], i8, void 0, true, void 0, a);
  }
  Q4.accumulate = L3;
  function oe(l2, i8 = (s15, x) => s15 === x, a) {
    let s15 = true, x;
    return v3(l2, (c) => {
      let h2 = s15 || !i8(c, x);
      return s15 = false, x = c, h2;
    }, a);
  }
  Q4.latch = oe;
  function z2(l2, i8, a) {
    return [Q4.filter(l2, i8, a), Q4.filter(l2, (s15) => !i8(s15), a)];
  }
  Q4.split = z2;
  function k3(l2, i8 = false, a = [], s15) {
    let x = a.slice(), c = l2((y) => {
      x ? x.push(y) : F3.fire(y);
    });
    s15 && s15.add(c);
    let h2 = () => {
      x == null ? void 0 : x.forEach((y) => F3.fire(y)), x = null;
    }, F3 = new C$2({ onWillAddFirstListener() {
      c || (c = l2((y) => F3.fire(y)), s15 && s15.add(c));
    }, onDidAddFirstListener() {
      x && (i8 ? setTimeout(h2) : h2());
    }, onDidRemoveLastListener() {
      c && c.dispose(), c = null;
    } });
    return s15 && s15.add(F3), F3.event;
  }
  Q4.buffer = k3;
  function ae2(l2, i8) {
    return (s15, x, c) => {
      let h2 = i8(new le2());
      return l2(function(F3) {
        let y = h2.evaluate(F3);
        y !== V2 && s15.call(x, y);
      }, void 0, c);
    };
  }
  Q4.chain = ae2;
  let V2 = Symbol("HaltChainable");
  class le2 {
    constructor() {
      this.steps = [];
    }
    map(i8) {
      return this.steps.push(i8), this;
    }
    forEach(i8) {
      return this.steps.push((a) => (i8(a), a)), this;
    }
    filter(i8) {
      return this.steps.push((a) => i8(a) ? a : V2), this;
    }
    reduce(i8, a) {
      let s15 = a;
      return this.steps.push((x) => (s15 = i8(s15, x), s15)), this;
    }
    latch(i8 = (a, s15) => a === s15) {
      let a = true, s15;
      return this.steps.push((x) => {
        let c = a || !i8(x, s15);
        return a = false, s15 = x, c ? x : V2;
      }), this;
    }
    evaluate(i8) {
      for (let a of this.steps) if (i8 = a(i8), i8 === V2) break;
      return i8;
    }
  }
  function u(l2, i8, a = (s15) => s15) {
    let s15 = (...F3) => h2.fire(a(...F3)), x = () => l2.on(i8, s15), c = () => l2.removeListener(i8, s15), h2 = new C$2({ onWillAddFirstListener: x, onDidRemoveLastListener: c });
    return h2.event;
  }
  Q4.fromNodeEventEmitter = u;
  function f(l2, i8, a = (s15) => s15) {
    let s15 = (...F3) => h2.fire(a(...F3)), x = () => l2.addEventListener(i8, s15), c = () => l2.removeEventListener(i8, s15), h2 = new C$2({ onWillAddFirstListener: x, onDidRemoveLastListener: c });
    return h2.event;
  }
  Q4.fromDOMEventEmitter = f;
  function m2(l2) {
    return new Promise((i8) => n(l2)(i8));
  }
  Q4.toPromise = m2;
  function g2(l2) {
    let i8 = new C$2();
    return l2.then((a) => {
      i8.fire(a);
    }, () => {
      i8.fire(void 0);
    }).finally(() => {
      i8.dispose();
    }), i8.event;
  }
  Q4.fromPromise = g2;
  function W2(l2, i8) {
    return l2((a) => i8.fire(a));
  }
  Q4.forward = W2;
  function xe2(l2, i8, a) {
    return i8(a), l2((s15) => i8(s15));
  }
  Q4.runAndSubscribe = xe2;
  class ze2 {
    constructor(i8, a) {
      this._observable = i8;
      this._counter = 0;
      this._hasChanged = false;
      let s15 = { onWillAddFirstListener: () => {
        i8.addObserver(this);
      }, onDidRemoveLastListener: () => {
        i8.removeObserver(this);
      } };
      this.emitter = new C$2(s15), a && a.add(this.emitter);
    }
    beginUpdate(i8) {
      this._counter++;
    }
    handlePossibleChange(i8) {
    }
    handleChange(i8, a) {
      this._hasChanged = true;
    }
    endUpdate(i8) {
      this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
    }
  }
  function ut3(l2, i8) {
    return new ze2(l2, i8).emitter.event;
  }
  Q4.fromObservable = ut3;
  function dt2(l2) {
    return (i8, a, s15) => {
      let x = 0, c = false, h2 = { beginUpdate() {
        x++;
      }, endUpdate() {
        x--, x === 0 && (l2.reportChanges(), c && (c = false, i8.call(a)));
      }, handlePossibleChange() {
      }, handleChange() {
        c = true;
      } };
      l2.addObserver(h2), l2.reportChanges();
      let F3 = { dispose() {
        l2.removeObserver(h2);
      } };
      return s15 instanceof U$2 ? s15.add(F3) : Array.isArray(s15) && s15.push(F3), F3;
    };
  }
  Q4.fromObservableLight = dt2;
})(it$1 || (it$1 = {}));
var M$1 = class M {
  constructor(e) {
    this.listenerCount = 0;
    this.invocationCount = 0;
    this.elapsedOverall = 0;
    this.durations = [];
    this.name = `${e}_${M._idPool++}`, M.all.add(this);
  }
  start(e) {
    this._stopWatch = new ne$1(), this.listenerCount = e;
  }
  stop() {
    if (this._stopWatch) {
      let e = this._stopWatch.elapsed();
      this.durations.push(e), this.elapsedOverall += e, this.invocationCount += 1, this._stopWatch = void 0;
    }
  }
};
M$1.all = /* @__PURE__ */ new Set(), M$1._idPool = 0;
var be$2 = M$1, We$2 = -1;
var ie$1 = class ie {
  constructor(e, t, n = (ie._idPool++).toString(16).padStart(3, "0")) {
    this._errorHandler = e;
    this.threshold = t;
    this.name = n;
    this._warnCountdown = 0;
  }
  dispose() {
    var _a2;
    (_a2 = this._stacks) == null ? void 0 : _a2.clear();
  }
  check(e, t) {
    let n = this.threshold;
    if (n <= 0 || t < n) return;
    this._stacks || (this._stacks = /* @__PURE__ */ new Map());
    let o2 = this._stacks.get(e.value) || 0;
    if (this._stacks.set(e.value, o2 + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
      this._warnCountdown = n * 0.5;
      let [d, v3] = this.getMostFrequentStack(), E = `[${this.name}] potential listener LEAK detected, having ${t} listeners already. MOST frequent listener (${v3}):`;
      console.warn(E), console.warn(d);
      let p = new De$2(E, d);
      this._errorHandler(p);
    }
    return () => {
      let d = this._stacks.get(e.value) || 0;
      this._stacks.set(e.value, d - 1);
    };
  }
  getMostFrequentStack() {
    if (!this._stacks) return;
    let e, t = 0;
    for (let [n, o2] of this._stacks) (!e || t < o2) && (e = [n, o2], t = o2);
    return e;
  }
};
ie$1._idPool = 1;
var Ee$2 = ie$1, K$2 = class r6 {
  constructor(e) {
    this.value = e;
  }
  static create() {
    let e = new Error();
    return new r6(e.stack ?? "");
  }
  print() {
    console.warn(this.value.split(`
`).slice(2).join(`
`));
  }
}, De$2 = class De2 extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerLeakError", this.stack = t;
  }
}, Ae$2 = class Ae extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerRefusalError", this.stack = t;
  }
}, st$2 = 0, N = class {
  constructor(e) {
    this.value = e;
    this.id = st$2++;
  }
}, ot$2 = 2, re$2;
var C$2 = class C2 {
  constructor(e) {
    var _a2, _b2, _c3, _d2;
    this._size = 0;
    this._options = e, this._leakageMon = ((_a2 = this._options) == null ? void 0 : _a2.leakWarningThreshold) ? new Ee$2((e == null ? void 0 : e.onListenerError) ?? Y$2, ((_b2 = this._options) == null ? void 0 : _b2.leakWarningThreshold) ?? We$2) : void 0, this._perfMon = ((_c3 = this._options) == null ? void 0 : _c3._profName) ? new be$2(this._options._profName) : void 0, this._deliveryQueue = (_d2 = this._options) == null ? void 0 : _d2.deliveryQueue;
  }
  dispose() {
    var _a2, _b2, _c3, _d2;
    if (!this._disposed) {
      if (this._disposed = true, ((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) === this && this._deliveryQueue.reset(), this._listeners) {
        this._listeners = void 0, this._size = 0;
      }
      (_c3 = (_b2 = this._options) == null ? void 0 : _b2.onDidRemoveLastListener) == null ? void 0 : _c3.call(_b2), (_d2 = this._leakageMon) == null ? void 0 : _d2.dispose();
    }
  }
  get event() {
    return this._event ?? (this._event = (e, t, n) => {
      var _a2, _b2, _c3, _d2, _e4;
      if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
        let p = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
        console.warn(p);
        let b2 = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], D3 = new Ae$2(`${p}. HINT: Stack shows most frequent listener (${b2[1]}-times)`, b2[0]);
        return (((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || Y$2)(D3), _$1.None;
      }
      if (this._disposed) return _$1.None;
      t && (e = e.bind(t));
      let o2 = new N(e), d;
      this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (o2.stack = K$2.create(), d = this._leakageMon.check(o2.stack, this._size + 1)), this._listeners ? this._listeners instanceof N ? (this._deliveryQueue ?? (this._deliveryQueue = new Fe$1()), this._listeners = [this._listeners, o2]) : this._listeners.push(o2) : ((_c3 = (_b2 = this._options) == null ? void 0 : _b2.onWillAddFirstListener) == null ? void 0 : _c3.call(_b2, this), this._listeners = o2, (_e4 = (_d2 = this._options) == null ? void 0 : _d2.onDidAddFirstListener) == null ? void 0 : _e4.call(_d2, this)), this._size++;
      let E = me$1(() => {
        d == null ? void 0 : d(), this._removeListener(o2);
      });
      if (n instanceof U$2 ? n.add(E) : Array.isArray(n) && n.push(E), re$2) ;
      return E;
    }), this._event;
  }
  _removeListener(e) {
    var _a2, _b2, _c3, _d2;
    if ((_b2 = (_a2 = this._options) == null ? void 0 : _a2.onWillRemoveListener) == null ? void 0 : _b2.call(_a2, this), !this._listeners) return;
    if (this._size === 1) {
      this._listeners = void 0, (_d2 = (_c3 = this._options) == null ? void 0 : _c3.onDidRemoveLastListener) == null ? void 0 : _d2.call(_c3, this), this._size = 0;
      return;
    }
    let t = this._listeners, n = t.indexOf(e);
    if (n === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
    this._size--, t[n] = void 0;
    let o2 = this._deliveryQueue.current === this;
    if (this._size * ot$2 <= t.length) {
      let d = 0;
      for (let v3 = 0; v3 < t.length; v3++) t[v3] ? t[d++] = t[v3] : o2 && (this._deliveryQueue.end--, d < this._deliveryQueue.i && this._deliveryQueue.i--);
      t.length = d;
    }
  }
  _deliver(e, t) {
    var _a2;
    if (!e) return;
    let n = ((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || Y$2;
    if (!n) {
      e.value(t);
      return;
    }
    try {
      e.value(t);
    } catch (o2) {
      n(o2);
    }
  }
  _deliverQueue(e) {
    let t = e.current._listeners;
    for (; e.i < e.end; ) this._deliver(t[e.i++], e.value);
    e.reset();
  }
  fire(e) {
    var _a2, _b2, _c3, _d2;
    if (((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) && (this._deliverQueue(this._deliveryQueue), (_b2 = this._perfMon) == null ? void 0 : _b2.stop()), (_c3 = this._perfMon) == null ? void 0 : _c3.start(this._size), this._listeners) if (this._listeners instanceof N) this._deliver(this._listeners, e);
    else {
      let t = this._deliveryQueue;
      t.enqueue(this, e, this._listeners.length), this._deliverQueue(t);
    }
    (_d2 = this._perfMon) == null ? void 0 : _d2.stop();
  }
  hasListeners() {
    return this._size > 0;
  }
};
var Fe$1 = class Fe2 {
  constructor() {
    this.i = -1;
    this.end = 0;
  }
  enqueue(e, t, n) {
    this.i = 0, this.end = n, this.current = e, this.value = t;
  }
  reset() {
    this.i = this.end, this.current = void 0, this.value = void 0;
  }
};
var w$1 = class r7 {
  constructor() {
    this._providers = /* @__PURE__ */ Object.create(null);
    this._active = "";
    this._onChange = new C$2();
    this.onChange = this._onChange.event;
    let e = new H$2();
    this.register(e), this._active = e.version, this._activeProvider = e;
  }
  static extractShouldJoin(e) {
    return (e & 1) !== 0;
  }
  static extractWidth(e) {
    return e >> 1 & 3;
  }
  static extractCharKind(e) {
    return e >> 3;
  }
  static createPropertyValue(e, t, n = false) {
    return (e & 16777215) << 3 | (t & 3) << 1 | (n ? 1 : 0);
  }
  dispose() {
    this._onChange.dispose();
  }
  get versions() {
    return Object.keys(this._providers);
  }
  get activeVersion() {
    return this._active;
  }
  set activeVersion(e) {
    if (!this._providers[e]) throw new Error(`unknown Unicode version "${e}"`);
    this._active = e, this._activeProvider = this._providers[e], this._onChange.fire(e);
  }
  register(e) {
    this._providers[e.version] = e;
  }
  wcwidth(e) {
    return this._activeProvider.wcwidth(e);
  }
  getStringCellWidth(e) {
    let t = 0, n = 0, o2 = e.length;
    for (let d = 0; d < o2; ++d) {
      let v3 = e.charCodeAt(d);
      if (55296 <= v3 && v3 <= 56319) {
        if (++d >= o2) return t + this.wcwidth(v3);
        let b2 = e.charCodeAt(d);
        56320 <= b2 && b2 <= 57343 ? v3 = (v3 - 55296) * 1024 + b2 - 56320 + 65536 : t += this.wcwidth(b2);
      }
      let E = this.charProperties(v3, n), p = r7.extractWidth(E);
      r7.extractShouldJoin(E) && (p -= r7.extractWidth(n)), t += p, n = E;
    }
    return t;
  }
  charProperties(e, t) {
    return this._activeProvider.charProperties(e, t);
  }
};
var ye$2 = [[768, 879], [1155, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1541], [1552, 1562], [1564, 1564], [1611, 1631], [1648, 1648], [1750, 1757], [1759, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2045, 2045], [2070, 2073], [2075, 2083], [2085, 2087], [2089, 2093], [2137, 2139], [2259, 2306], [2362, 2362], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2391], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2558, 2558], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2641, 2641], [2672, 2673], [2677, 2677], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2810, 2815], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2884], [2893, 2893], [2902, 2902], [2914, 2915], [2946, 2946], [3008, 3008], [3021, 3021], [3072, 3072], [3076, 3076], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3170, 3171], [3201, 3201], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3328, 3329], [3387, 3388], [3393, 3396], [3405, 3405], [3426, 3427], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3981, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4151], [4153, 4154], [4157, 4158], [4184, 4185], [4190, 4192], [4209, 4212], [4226, 4226], [4229, 4230], [4237, 4237], [4253, 4253], [4448, 4607], [4957, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6158], [6277, 6278], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6683, 6683], [6742, 6742], [6744, 6750], [6752, 6752], [6754, 6754], [6757, 6764], [6771, 6780], [6783, 6783], [6832, 6846], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7040, 7041], [7074, 7077], [7080, 7081], [7083, 7085], [7142, 7142], [7144, 7145], [7149, 7149], [7151, 7153], [7212, 7219], [7222, 7223], [7376, 7378], [7380, 7392], [7394, 7400], [7405, 7405], [7412, 7412], [7416, 7417], [7616, 7673], [7675, 7679], [8203, 8207], [8234, 8238], [8288, 8292], [8294, 8303], [8400, 8432], [11503, 11505], [11647, 11647], [11744, 11775], [12330, 12333], [12441, 12442], [42607, 42610], [42612, 42621], [42654, 42655], [42736, 42737], [43010, 43010], [43014, 43014], [43019, 43019], [43045, 43046], [43204, 43205], [43232, 43249], [43263, 43263], [43302, 43309], [43335, 43345], [43392, 43394], [43443, 43443], [43446, 43449], [43452, 43453], [43493, 43493], [43561, 43566], [43569, 43570], [43573, 43574], [43587, 43587], [43596, 43596], [43644, 43644], [43696, 43696], [43698, 43700], [43703, 43704], [43710, 43711], [43713, 43713], [43756, 43757], [43766, 43766], [44005, 44005], [44008, 44008], [44013, 44013], [64286, 64286], [65024, 65039], [65056, 65071], [65279, 65279], [65529, 65531]], lt$2 = [[66045, 66045], [66272, 66272], [66422, 66426], [68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [68325, 68326], [68900, 68903], [69446, 69456], [69633, 69633], [69688, 69702], [69759, 69761], [69811, 69814], [69817, 69818], [69821, 69821], [69837, 69837], [69888, 69890], [69927, 69931], [69933, 69940], [70003, 70003], [70016, 70017], [70070, 70078], [70089, 70092], [70191, 70193], [70196, 70196], [70198, 70199], [70206, 70206], [70367, 70367], [70371, 70378], [70400, 70401], [70459, 70460], [70464, 70464], [70502, 70508], [70512, 70516], [70712, 70719], [70722, 70724], [70726, 70726], [70750, 70750], [70835, 70840], [70842, 70842], [70847, 70848], [70850, 70851], [71090, 71093], [71100, 71101], [71103, 71104], [71132, 71133], [71219, 71226], [71229, 71229], [71231, 71232], [71339, 71339], [71341, 71341], [71344, 71349], [71351, 71351], [71453, 71455], [71458, 71461], [71463, 71467], [71727, 71735], [71737, 71738], [72148, 72151], [72154, 72155], [72160, 72160], [72193, 72202], [72243, 72248], [72251, 72254], [72263, 72263], [72273, 72278], [72281, 72283], [72330, 72342], [72344, 72345], [72752, 72758], [72760, 72765], [72767, 72767], [72850, 72871], [72874, 72880], [72882, 72883], [72885, 72886], [73009, 73014], [73018, 73018], [73020, 73021], [73023, 73029], [73031, 73031], [73104, 73105], [73109, 73109], [73111, 73111], [73459, 73460], [78896, 78904], [92912, 92916], [92976, 92982], [94031, 94031], [94095, 94098], [113821, 113822], [113824, 113827], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [121344, 121398], [121403, 121452], [121461, 121461], [121476, 121476], [121499, 121503], [121505, 121519], [122880, 122886], [122888, 122904], [122907, 122913], [122915, 122916], [122918, 122922], [123184, 123190], [123628, 123631], [125136, 125142], [125252, 125258], [917505, 917505], [917536, 917631], [917760, 917999]], ge$2 = [[4352, 4447], [8986, 8987], [9001, 9002], [9193, 9196], [9200, 9200], [9203, 9203], [9725, 9726], [9748, 9749], [9800, 9811], [9855, 9855], [9875, 9875], [9889, 9889], [9898, 9899], [9917, 9918], [9924, 9925], [9934, 9934], [9940, 9940], [9962, 9962], [9970, 9971], [9973, 9973], [9978, 9978], [9981, 9981], [9989, 9989], [9994, 9995], [10024, 10024], [10060, 10060], [10062, 10062], [10067, 10069], [10071, 10071], [10133, 10135], [10160, 10160], [10175, 10175], [11035, 11036], [11088, 11088], [11093, 11093], [11904, 11929], [11931, 12019], [12032, 12245], [12272, 12283], [12288, 12329], [12334, 12350], [12353, 12438], [12443, 12543], [12549, 12591], [12593, 12686], [12688, 12730], [12736, 12771], [12784, 12830], [12832, 12871], [12880, 19903], [19968, 42124], [42128, 42182], [43360, 43388], [44032, 55203], [63744, 64255], [65040, 65049], [65072, 65106], [65108, 65126], [65128, 65131], [65281, 65376], [65504, 65510]], xt$2 = [[94176, 94179], [94208, 100343], [100352, 101106], [110592, 110878], [110928, 110930], [110948, 110951], [110960, 111355], [126980, 126980], [127183, 127183], [127374, 127374], [127377, 127386], [127488, 127490], [127504, 127547], [127552, 127560], [127568, 127569], [127584, 127589], [127744, 127776], [127789, 127797], [127799, 127868], [127870, 127891], [127904, 127946], [127951, 127955], [127968, 127984], [127988, 127988], [127992, 128062], [128064, 128064], [128066, 128252], [128255, 128317], [128331, 128334], [128336, 128359], [128378, 128378], [128405, 128406], [128420, 128420], [128507, 128591], [128640, 128709], [128716, 128716], [128720, 128722], [128725, 128725], [128747, 128748], [128756, 128762], [128992, 129003], [129293, 129393], [129395, 129398], [129402, 129442], [129445, 129450], [129454, 129482], [129485, 129535], [129648, 129651], [129656, 129658], [129664, 129666], [129680, 129685], [131072, 196605], [196608, 262141]], I;
function je$1(r8, e) {
  let t = 0, n = e.length - 1, o2;
  if (r8 < e[0][0] || r8 > e[n][1]) return false;
  for (; n >= t; ) if (o2 = t + n >> 1, r8 > e[o2][1]) t = o2 + 1;
  else if (r8 < e[o2][0]) n = o2 - 1;
  else return true;
  return false;
}
var se$1 = class se {
  constructor() {
    this.version = "11";
    if (!I) {
      I = new Uint8Array(65536), I.fill(1), I[0] = 0, I.fill(0, 1, 32), I.fill(0, 127, 160);
      for (let e = 0; e < ye$2.length; ++e) I.fill(0, ye$2[e][0], ye$2[e][1] + 1);
      for (let e = 0; e < ge$2.length; ++e) I.fill(2, ge$2[e][0], ge$2[e][1] + 1);
    }
  }
  wcwidth(e) {
    return e < 32 ? 0 : e < 127 ? 1 : e < 65536 ? I[e] : je$1(e, lt$2) ? 0 : je$1(e, xt$2) ? 2 : 1;
  }
  charProperties(e, t) {
    let n = this.wcwidth(e), o2 = n === 0 && t !== 0;
    if (o2) {
      let d = w$1.extractWidth(t);
      d === 0 ? o2 = false : d > n && (n = d);
    }
    return w$1.createPropertyValue(0, n, o2);
  }
};
var Ke = class {
  activate(e) {
    e.unicode.register(new se$1());
  }
  dispose() {
  }
};
/**
 * Copyright (c) 2014-2024 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 */
var v$1 = class v {
  constructor(e, t, n, o2 = {}) {
    this._terminal = e;
    this._regex = t;
    this._handler = n;
    this._options = o2;
  }
  provideLinks(e, t) {
    let n = g.computeLink(e, this._regex, this._terminal, this._handler);
    t(this._addCallbacks(n));
  }
  _addCallbacks(e) {
    return e.map((t) => (t.leave = this._options.leave, t.hover = (n, o2) => {
      if (this._options.hover) {
        let { range: p } = t;
        this._options.hover(n, o2, p);
      }
    }, t));
  }
};
function k$1(l2) {
  try {
    let e = new URL(l2), t = e.password && e.username ? `${e.protocol}//${e.username}:${e.password}@${e.host}` : e.username ? `${e.protocol}//${e.username}@${e.host}` : `${e.protocol}//${e.host}`;
    return l2.toLocaleLowerCase().startsWith(t.toLocaleLowerCase());
  } catch {
    return false;
  }
}
var g = class l {
  static computeLink(e, t, n, o2) {
    let p = new RegExp(t.source, (t.flags || "") + "g"), [i8, r8] = l._getWindowedLineStrings(e - 1, n), s15 = i8.join(""), a, d = [];
    for (; a = p.exec(s15); ) {
      let u = a[0];
      if (!k$1(u)) continue;
      let [c, h2] = l._mapStrIdx(n, r8, 0, a.index), [m2, f] = l._mapStrIdx(n, c, h2, u.length);
      if (c === -1 || h2 === -1 || m2 === -1 || f === -1) continue;
      let b2 = { start: { x: h2 + 1, y: c + 1 }, end: { x: f, y: m2 + 1 } };
      d.push({ range: b2, text: u, activate: o2 });
    }
    return d;
  }
  static _getWindowedLineStrings(e, t) {
    let n, o2 = e, p = e, i8 = 0, r8 = "", s15 = [];
    if (n = t.buffer.active.getLine(e)) {
      let a = n.translateToString(true);
      if (n.isWrapped && a[0] !== " ") {
        for (i8 = 0; (n = t.buffer.active.getLine(--o2)) && i8 < 2048 && (r8 = n.translateToString(true), i8 += r8.length, s15.push(r8), !(!n.isWrapped || r8.indexOf(" ") !== -1)); ) ;
        s15.reverse();
      }
      for (s15.push(a), i8 = 0; (n = t.buffer.active.getLine(++p)) && n.isWrapped && i8 < 2048 && (r8 = n.translateToString(true), i8 += r8.length, s15.push(r8), r8.indexOf(" ") === -1); ) ;
    }
    return [s15, o2];
  }
  static _mapStrIdx(e, t, n, o2) {
    let p = e.buffer.active, i8 = p.getNullCell(), r8 = n;
    for (; o2; ) {
      let s15 = p.getLine(t);
      if (!s15) return [-1, -1];
      for (let a = r8; a < s15.length; ++a) {
        s15.getCell(a, i8);
        let d = i8.getChars();
        if (i8.getWidth() && (o2 -= d.length || 1, a === s15.length - 1 && d === "")) {
          let c = p.getLine(t + 1);
          c && c.isWrapped && (c.getCell(0, i8), i8.getWidth() === 2 && (o2 += 1));
        }
        if (o2 < 0) return [t, a];
      }
      t++, r8 = 0;
    }
    return [t, r8];
  }
};
var _2 = /(https?|HTTPS?):[/]{2}[^\s"'!*(){}|\\\^<>`]*[^\s"':,.!?{}|\\\^~\[\]`()<>]/;
function w(l2, e) {
  let t = window.open();
  if (t) {
    try {
      t.opener = null;
    } catch {
    }
    t.location.href = e;
  } else console.warn("Opening link blocked as opener could not be cleared");
}
var L$1 = class L {
  constructor(e = w, t = {}) {
    this._handler = e;
    this._options = t;
  }
  activate(e) {
    this._terminal = e;
    let t = this._options, n = t.urlRegex || _2;
    this._linkProvider = this._terminal.registerLinkProvider(new v$1(this._terminal, n, this._handler, t));
  }
  dispose() {
    var _a2;
    (_a2 = this._linkProvider) == null ? void 0 : _a2.dispose();
  }
};
/**
 * Copyright (c) 2014-2024 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 */
var Yi$1 = (i8, e, t, n) => {
  for (var s15 = e, o2 = i8.length - 1, r8; o2 >= 0; o2--) (r8 = i8[o2]) && (s15 = r8(s15) || s15);
  return s15;
}, Qi = (i8, e) => (t, n) => e(t, n, i8);
var pi = class {
  constructor() {
    this.listeners = [], this.unexpectedErrorHandler = function(e) {
      setTimeout(() => {
        throw e.stack ? bt$1.isErrorNoTelemetry(e) ? new bt$1(e.message + `

` + e.stack) : new Error(e.message + `

` + e.stack) : e;
      }, 0);
    };
  }
  addListener(e) {
    return this.listeners.push(e), () => {
      this._removeListener(e);
    };
  }
  emit(e) {
    this.listeners.forEach((t) => {
      t(e);
    });
  }
  _removeListener(e) {
    this.listeners.splice(this.listeners.indexOf(e), 1);
  }
  setUnexpectedErrorHandler(e) {
    this.unexpectedErrorHandler = e;
  }
  getUnexpectedErrorHandler() {
    return this.unexpectedErrorHandler;
  }
  onUnexpectedError(e) {
    this.unexpectedErrorHandler(e), this.emit(e);
  }
  onUnexpectedExternalError(e) {
    this.unexpectedErrorHandler(e);
  }
}, Rr$1 = new pi();
function Pe(i8) {
  Dr$1(i8) || Rr$1.onUnexpectedError(i8);
}
var fi = "Canceled";
function Dr$1(i8) {
  return i8 instanceof Ye$1 ? true : i8 instanceof Error && i8.name === fi && i8.message === fi;
}
var Ye$1 = class Ye extends Error {
  constructor() {
    super(fi), this.name = this.message;
  }
};
var bt$1 = class i extends Error {
  constructor(e) {
    super(e), this.name = "CodeExpectedError";
  }
  static fromError(e) {
    if (e instanceof i) return e;
    let t = new i();
    return t.message = e.message, t.stack = e.stack, t;
  }
  static isErrorNoTelemetry(e) {
    return e.name === "CodeExpectedError";
  }
};
var en$1;
((a) => {
  function i8(l2) {
    return l2 < 0;
  }
  a.isLessThan = i8;
  function e(l2) {
    return l2 <= 0;
  }
  a.isLessThanOrEqual = e;
  function t(l2) {
    return l2 > 0;
  }
  a.isGreaterThan = t;
  function n(l2) {
    return l2 === 0;
  }
  a.isNeitherLessOrGreaterThan = n, a.greaterThan = 1, a.lessThan = -1, a.neitherLessOrGreaterThan = 0;
})(en$1 || (en$1 = {}));
function mi$1(i8, e) {
  let t = this, n = false, s15;
  return function() {
    if (n) return s15;
    if (n = true, e) ;
    else s15 = i8.apply(t, arguments);
    return s15;
  };
}
var _i$1;
((W2) => {
  function i8(E) {
    return E && typeof E == "object" && typeof E[Symbol.iterator] == "function";
  }
  W2.is = i8;
  let e = Object.freeze([]);
  function t() {
    return e;
  }
  W2.empty = t;
  function* n(E) {
    yield E;
  }
  W2.single = n;
  function s15(E) {
    return i8(E) ? E : n(E);
  }
  W2.wrap = s15;
  function o2(E) {
    return E || e;
  }
  W2.from = o2;
  function* r8(E) {
    for (let y = E.length - 1; y >= 0; y--) yield E[y];
  }
  W2.reverse = r8;
  function a(E) {
    return !E || E[Symbol.iterator]().next().done === true;
  }
  W2.isEmpty = a;
  function l2(E) {
    return E[Symbol.iterator]().next().value;
  }
  W2.first = l2;
  function u(E, y) {
    let w2 = 0;
    for (let G4 of E) if (y(G4, w2++)) return true;
    return false;
  }
  W2.some = u;
  function c(E, y) {
    for (let w2 of E) if (y(w2)) return w2;
  }
  W2.find = c;
  function* d(E, y) {
    for (let w2 of E) y(w2) && (yield w2);
  }
  W2.filter = d;
  function* h2(E, y) {
    let w2 = 0;
    for (let G4 of E) yield y(G4, w2++);
  }
  W2.map = h2;
  function* f(E, y) {
    let w2 = 0;
    for (let G4 of E) yield* y(G4, w2++);
  }
  W2.flatMap = f;
  function* I2(...E) {
    for (let y of E) yield* y;
  }
  W2.concat = I2;
  function L3(E, y, w2) {
    let G4 = w2;
    for (let ue2 of E) G4 = y(G4, ue2);
    return G4;
  }
  W2.reduce = L3;
  function* M3(E, y, w2 = E.length) {
    for (y < 0 && (y += E.length), w2 < 0 ? w2 += E.length : w2 > E.length && (w2 = E.length); y < w2; y++) yield E[y];
  }
  W2.slice = M3;
  function q2(E, y = Number.POSITIVE_INFINITY) {
    let w2 = [];
    if (y === 0) return [w2, E];
    let G4 = E[Symbol.iterator]();
    for (let ue2 = 0; ue2 < y; ue2++) {
      let Se2 = G4.next();
      if (Se2.done) return [w2, W2.empty()];
      w2.push(Se2.value);
    }
    return [w2, { [Symbol.iterator]() {
      return G4;
    } }];
  }
  W2.consume = q2;
  async function S2(E) {
    let y = [];
    for await (let w2 of E) y.push(w2);
    return Promise.resolve(y);
  }
  W2.asyncToArray = S2;
})(_i$1 || (_i$1 = {}));
function Et(i8) {
  return i8;
}
function Qe(i8, e) {
}
function un$1(i8) {
  if (_i$1.is(i8)) {
    let e = [];
    for (let t of i8) if (t) try {
      t.dispose();
    } catch (n) {
      e.push(n);
    }
    if (e.length === 1) throw e[0];
    if (e.length > 1) throw new AggregateError(e, "Encountered errors while disposing of store");
    return Array.isArray(i8) ? [] : i8;
  } else if (i8) return i8.dispose(), i8;
}
function It$1(...i8) {
  let e = O(() => un$1(i8));
  return e;
}
function O(i8) {
  let e = Et({ dispose: mi$1(() => {
    i8();
  }) });
  return e;
}
var xt$1 = class xt {
  constructor() {
    this._toDispose = /* @__PURE__ */ new Set();
    this._isDisposed = false;
  }
  dispose() {
    this._isDisposed || (this._isDisposed = true, this.clear());
  }
  get isDisposed() {
    return this._isDisposed;
  }
  clear() {
    if (this._toDispose.size !== 0) try {
      un$1(this._toDispose);
    } finally {
      this._toDispose.clear();
    }
  }
  add(e) {
    if (!e) return e;
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._isDisposed ? xt.DISABLE_DISPOSED_WARNING || console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack) : this._toDispose.add(e), e;
  }
  delete(e) {
    if (e) {
      if (e === this) throw new Error("Cannot dispose a disposable on itself!");
      this._toDispose.delete(e), e.dispose();
    }
  }
  deleteAndLeak(e) {
    e && this._toDispose.has(e) && (this._toDispose.delete(e), Qe());
  }
};
xt$1.DISABLE_DISPOSED_WARNING = false;
var fe$1 = xt$1, B$1 = class B2 {
  constructor() {
    this._store = new fe$1();
    Qe(this._store);
  }
  dispose() {
    this._store.dispose();
  }
  _register(e) {
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._store.add(e);
  }
};
B$1.None = Object.freeze({ dispose() {
} });
var be$1 = class be2 {
  constructor() {
    this._isDisposed = false;
  }
  get value() {
    return this._isDisposed ? void 0 : this._value;
  }
  set value(e) {
    var _a2;
    this._isDisposed || e === this._value || ((_a2 = this._value) == null ? void 0 : _a2.dispose(), this._value = e);
  }
  clear() {
    this.value = void 0;
  }
  dispose() {
    var _a2;
    this._isDisposed = true, (_a2 = this._value) == null ? void 0 : _a2.dispose(), this._value = void 0;
  }
  clearAndLeak() {
    let e = this._value;
    return this._value = void 0, e;
  }
};
var Lt$1 = typeof process < "u" && "title" in process, Ze$1 = Lt$1 ? "node" : navigator.userAgent, bi$1 = Lt$1 ? "node" : navigator.platform, cn$1 = Ze$1.includes("Firefox"), dn$1 = Ze$1.includes("Edge"), vi$1 = /^((?!chrome|android).)*safari/i.test(Ze$1);
function hn$1() {
  if (!vi$1) return 0;
  let i8 = Ze$1.match(/Version\/(\d+)/);
  return i8 === null || i8.length < 2 ? 0 : parseInt(i8[1]);
}
bi$1.indexOf("Linux") >= 0;
var pn$1 = "";
var K$1 = 0, V = 0, C$1 = 0, U$1 = 0, Z = { css: "#00000000", rgba: 0 }, X$1;
((n) => {
  function i8(s15, o2, r8, a) {
    return a !== void 0 ? `#${Oe(s15)}${Oe(o2)}${Oe(r8)}${Oe(a)}` : `#${Oe(s15)}${Oe(o2)}${Oe(r8)}`;
  }
  n.toCss = i8;
  function e(s15, o2, r8, a = 255) {
    return (s15 << 24 | o2 << 16 | r8 << 8 | a) >>> 0;
  }
  n.toRgba = e;
  function t(s15, o2, r8, a) {
    return { css: n.toCss(s15, o2, r8, a), rgba: n.toRgba(s15, o2, r8, a) };
  }
  n.toColor = t;
})(X$1 || (X$1 = {}));
var Ue$1;
((a) => {
  function i8(l2, u) {
    if (U$1 = (u.rgba & 255) / 255, U$1 === 1) return { css: u.css, rgba: u.rgba };
    let c = u.rgba >> 24 & 255, d = u.rgba >> 16 & 255, h2 = u.rgba >> 8 & 255, f = l2.rgba >> 24 & 255, I2 = l2.rgba >> 16 & 255, L3 = l2.rgba >> 8 & 255;
    K$1 = f + Math.round((c - f) * U$1), V = I2 + Math.round((d - I2) * U$1), C$1 = L3 + Math.round((h2 - L3) * U$1);
    let M3 = X$1.toCss(K$1, V, C$1), q2 = X$1.toRgba(K$1, V, C$1);
    return { css: M3, rgba: q2 };
  }
  a.blend = i8;
  function e(l2) {
    return (l2.rgba & 255) === 255;
  }
  a.isOpaque = e;
  function t(l2, u, c) {
    let d = Te$1.ensureContrastRatio(l2.rgba, u.rgba, c);
    if (d) return X$1.toColor(d >> 24 & 255, d >> 16 & 255, d >> 8 & 255);
  }
  a.ensureContrastRatio = t;
  function n(l2) {
    let u = (l2.rgba | 255) >>> 0;
    return [K$1, V, C$1] = Te$1.toChannels(u), { css: X$1.toCss(K$1, V, C$1), rgba: u };
  }
  a.opaque = n;
  function s15(l2, u) {
    return U$1 = Math.round(u * 255), [K$1, V, C$1] = Te$1.toChannels(l2.rgba), { css: X$1.toCss(K$1, V, C$1, U$1), rgba: X$1.toRgba(K$1, V, C$1, U$1) };
  }
  a.opacity = s15;
  function o2(l2, u) {
    return U$1 = l2.rgba & 255, s15(l2, U$1 * u / 255);
  }
  a.multiplyOpacity = o2;
  function r8(l2) {
    return [l2.rgba >> 24 & 255, l2.rgba >> 16 & 255, l2.rgba >> 8 & 255];
  }
  a.toColorRGB = r8;
})(Ue$1 || (Ue$1 = {}));
var Fr$1;
((n) => {
  let i8, e;
  try {
    let s15 = document.createElement("canvas");
    s15.width = 1, s15.height = 1;
    let o2 = s15.getContext("2d", { willReadFrequently: true });
    o2 && (i8 = o2, i8.globalCompositeOperation = "copy", e = i8.createLinearGradient(0, 0, 1, 1));
  } catch {
  }
  function t(s15) {
    if (s15.match(/#[\da-f]{3,8}/i)) switch (s15.length) {
      case 4:
        return K$1 = parseInt(s15.slice(1, 2).repeat(2), 16), V = parseInt(s15.slice(2, 3).repeat(2), 16), C$1 = parseInt(s15.slice(3, 4).repeat(2), 16), X$1.toColor(K$1, V, C$1);
      case 5:
        return K$1 = parseInt(s15.slice(1, 2).repeat(2), 16), V = parseInt(s15.slice(2, 3).repeat(2), 16), C$1 = parseInt(s15.slice(3, 4).repeat(2), 16), U$1 = parseInt(s15.slice(4, 5).repeat(2), 16), X$1.toColor(K$1, V, C$1, U$1);
      case 7:
        return { css: s15, rgba: (parseInt(s15.slice(1), 16) << 8 | 255) >>> 0 };
      case 9:
        return { css: s15, rgba: parseInt(s15.slice(1), 16) >>> 0 };
    }
    let o2 = s15.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*(0|1|\d?\.(\d+))\s*)?\)/);
    if (o2) return K$1 = parseInt(o2[1]), V = parseInt(o2[2]), C$1 = parseInt(o2[3]), U$1 = Math.round((o2[5] === void 0 ? 1 : parseFloat(o2[5])) * 255), X$1.toColor(K$1, V, C$1, U$1);
    if (!i8 || !e) throw new Error("css.toColor: Unsupported css format");
    if (i8.fillStyle = e, i8.fillStyle = s15, typeof i8.fillStyle != "string") throw new Error("css.toColor: Unsupported css format");
    if (i8.fillRect(0, 0, 1, 1), [K$1, V, C$1, U$1] = i8.getImageData(0, 0, 1, 1).data, U$1 !== 255) throw new Error("css.toColor: Unsupported css format");
    return { rgba: X$1.toRgba(K$1, V, C$1, U$1), css: s15 };
  }
  n.toColor = t;
})(Fr$1 || (Fr$1 = {}));
var Y$1;
((t) => {
  function i8(n) {
    return e(n >> 16 & 255, n >> 8 & 255, n & 255);
  }
  t.relativeLuminance = i8;
  function e(n, s15, o2) {
    let r8 = n / 255, a = s15 / 255, l2 = o2 / 255, u = r8 <= 0.03928 ? r8 / 12.92 : Math.pow((r8 + 0.055) / 1.055, 2.4), c = a <= 0.03928 ? a / 12.92 : Math.pow((a + 0.055) / 1.055, 2.4), d = l2 <= 0.03928 ? l2 / 12.92 : Math.pow((l2 + 0.055) / 1.055, 2.4);
    return u * 0.2126 + c * 0.7152 + d * 0.0722;
  }
  t.relativeLuminance2 = e;
})(Y$1 || (Y$1 = {}));
var Te$1;
((o2) => {
  function i8(r8, a) {
    if (U$1 = (a & 255) / 255, U$1 === 1) return a;
    let l2 = a >> 24 & 255, u = a >> 16 & 255, c = a >> 8 & 255, d = r8 >> 24 & 255, h2 = r8 >> 16 & 255, f = r8 >> 8 & 255;
    return K$1 = d + Math.round((l2 - d) * U$1), V = h2 + Math.round((u - h2) * U$1), C$1 = f + Math.round((c - f) * U$1), X$1.toRgba(K$1, V, C$1);
  }
  o2.blend = i8;
  function e(r8, a, l2) {
    let u = Y$1.relativeLuminance(r8 >> 8), c = Y$1.relativeLuminance(a >> 8);
    if (ve$1(u, c) < l2) {
      if (c < u) {
        let I2 = t(r8, a, l2), L3 = ve$1(u, Y$1.relativeLuminance(I2 >> 8));
        if (L3 < l2) {
          let M3 = n(r8, a, l2), q2 = ve$1(u, Y$1.relativeLuminance(M3 >> 8));
          return L3 > q2 ? I2 : M3;
        }
        return I2;
      }
      let h2 = n(r8, a, l2), f = ve$1(u, Y$1.relativeLuminance(h2 >> 8));
      if (f < l2) {
        let I2 = t(r8, a, l2), L3 = ve$1(u, Y$1.relativeLuminance(I2 >> 8));
        return f > L3 ? h2 : I2;
      }
      return h2;
    }
  }
  o2.ensureContrastRatio = e;
  function t(r8, a, l2) {
    let u = r8 >> 24 & 255, c = r8 >> 16 & 255, d = r8 >> 8 & 255, h2 = a >> 24 & 255, f = a >> 16 & 255, I2 = a >> 8 & 255, L3 = ve$1(Y$1.relativeLuminance2(h2, f, I2), Y$1.relativeLuminance2(u, c, d));
    for (; L3 < l2 && (h2 > 0 || f > 0 || I2 > 0); ) h2 -= Math.max(0, Math.ceil(h2 * 0.1)), f -= Math.max(0, Math.ceil(f * 0.1)), I2 -= Math.max(0, Math.ceil(I2 * 0.1)), L3 = ve$1(Y$1.relativeLuminance2(h2, f, I2), Y$1.relativeLuminance2(u, c, d));
    return (h2 << 24 | f << 16 | I2 << 8 | 255) >>> 0;
  }
  o2.reduceLuminance = t;
  function n(r8, a, l2) {
    let u = r8 >> 24 & 255, c = r8 >> 16 & 255, d = r8 >> 8 & 255, h2 = a >> 24 & 255, f = a >> 16 & 255, I2 = a >> 8 & 255, L3 = ve$1(Y$1.relativeLuminance2(h2, f, I2), Y$1.relativeLuminance2(u, c, d));
    for (; L3 < l2 && (h2 < 255 || f < 255 || I2 < 255); ) h2 = Math.min(255, h2 + Math.ceil((255 - h2) * 0.1)), f = Math.min(255, f + Math.ceil((255 - f) * 0.1)), I2 = Math.min(255, I2 + Math.ceil((255 - I2) * 0.1)), L3 = ve$1(Y$1.relativeLuminance2(h2, f, I2), Y$1.relativeLuminance2(u, c, d));
    return (h2 << 24 | f << 16 | I2 << 8 | 255) >>> 0;
  }
  o2.increaseLuminance = n;
  function s15(r8) {
    return [r8 >> 24 & 255, r8 >> 16 & 255, r8 >> 8 & 255, r8 & 255];
  }
  o2.toChannels = s15;
})(Te$1 || (Te$1 = {}));
function Oe(i8) {
  let e = i8.toString(16);
  return e.length < 2 ? "0" + e : e;
}
function ve$1(i8, e) {
  return i8 < e ? (e + 0.05) / (i8 + 0.05) : (i8 + 0.05) / (e + 0.05);
}
function F$1(i8) {
  if (!i8) throw new Error("value must not be falsy");
  return i8;
}
function Rt$1(i8) {
  return 57508 <= i8 && i8 <= 57558;
}
function fn$1(i8) {
  return 57520 <= i8 && i8 <= 57527;
}
function kr$1(i8) {
  return 57344 <= i8 && i8 <= 63743;
}
function Pr$1(i8) {
  return 9472 <= i8 && i8 <= 9631;
}
function Br$1(i8) {
  return i8 >= 128512 && i8 <= 128591 || i8 >= 127744 && i8 <= 128511 || i8 >= 128640 && i8 <= 128767 || i8 >= 9728 && i8 <= 9983 || i8 >= 9984 && i8 <= 10175 || i8 >= 65024 && i8 <= 65039 || i8 >= 129280 && i8 <= 129535 || i8 >= 127462 && i8 <= 127487;
}
function mn$1(i8, e, t, n) {
  return e === 1 && t > Math.ceil(n * 1.5) && i8 !== void 0 && i8 > 255 && !Br$1(i8) && !Rt$1(i8) && !kr$1(i8);
}
function Dt$1(i8) {
  return Rt$1(i8) || Pr$1(i8);
}
function _n$1() {
  return { css: { canvas: wt$1(), cell: wt$1() }, device: { canvas: wt$1(), cell: wt$1(), char: { width: 0, height: 0, left: 0, top: 0 } } };
}
function wt$1() {
  return { width: 0, height: 0 };
}
function bn$1(i8, e, t = 0) {
  return (i8 - (Math.round(e) * 2 - t)) % (Math.round(e) * 2);
}
var j$1 = 0, z$1 = 0, me = false, ge$1 = false, Mt$1 = false, J$1, Ti$1 = 0, At = class {
  constructor(e, t, n, s15, o2, r8) {
    this._terminal = e;
    this._optionService = t;
    this._selectionRenderModel = n;
    this._decorationService = s15;
    this._coreBrowserService = o2;
    this._themeService = r8;
    this.result = { fg: 0, bg: 0, ext: 0 };
  }
  resolve(e, t, n, s15) {
    if (this.result.bg = e.bg, this.result.fg = e.fg, this.result.ext = e.bg & 268435456 ? e.extended.ext : 0, z$1 = 0, j$1 = 0, ge$1 = false, me = false, Mt$1 = false, J$1 = this._themeService.colors, Ti$1 = 0, e.getCode() !== 0 && e.extended.underlineStyle === 4) {
      let r8 = Math.max(1, Math.floor(this._optionService.rawOptions.fontSize * this._coreBrowserService.dpr / 15));
      Ti$1 = t * s15 % (Math.round(r8) * 2);
    }
    if (this._decorationService.forEachDecorationAtCell(t, n, "bottom", (r8) => {
      r8.backgroundColorRGB && (z$1 = r8.backgroundColorRGB.rgba >> 8 & 16777215, ge$1 = true), r8.foregroundColorRGB && (j$1 = r8.foregroundColorRGB.rgba >> 8 & 16777215, me = true);
    }), Mt$1 = this._selectionRenderModel.isCellSelected(this._terminal, t, n), Mt$1) {
      if (this.result.fg & 67108864 || (this.result.bg & 50331648) !== 0) {
        if (this.result.fg & 67108864) switch (this.result.fg & 50331648) {
          case 16777216:
          case 33554432:
            z$1 = this._themeService.colors.ansi[this.result.fg & 255].rgba;
            break;
          case 50331648:
            z$1 = (this.result.fg & 16777215) << 8 | 255;
            break;
          case 0:
          default:
            z$1 = this._themeService.colors.foreground.rgba;
        }
        else switch (this.result.bg & 50331648) {
          case 16777216:
          case 33554432:
            z$1 = this._themeService.colors.ansi[this.result.bg & 255].rgba;
            break;
          case 50331648:
            z$1 = (this.result.bg & 16777215) << 8 | 255;
            break;
        }
        z$1 = Te$1.blend(z$1, (this._coreBrowserService.isFocused ? J$1.selectionBackgroundOpaque : J$1.selectionInactiveBackgroundOpaque).rgba & 4294967040 | 128) >> 8 & 16777215;
      } else z$1 = (this._coreBrowserService.isFocused ? J$1.selectionBackgroundOpaque : J$1.selectionInactiveBackgroundOpaque).rgba >> 8 & 16777215;
      if (ge$1 = true, J$1.selectionForeground && (j$1 = J$1.selectionForeground.rgba >> 8 & 16777215, me = true), Dt$1(e.getCode())) {
        if (this.result.fg & 67108864 && (this.result.bg & 50331648) === 0) j$1 = (this._coreBrowserService.isFocused ? J$1.selectionBackgroundOpaque : J$1.selectionInactiveBackgroundOpaque).rgba >> 8 & 16777215;
        else {
          if (this.result.fg & 67108864) switch (this.result.bg & 50331648) {
            case 16777216:
            case 33554432:
              j$1 = this._themeService.colors.ansi[this.result.bg & 255].rgba;
              break;
            case 50331648:
              j$1 = (this.result.bg & 16777215) << 8 | 255;
              break;
          }
          else switch (this.result.fg & 50331648) {
            case 16777216:
            case 33554432:
              j$1 = this._themeService.colors.ansi[this.result.fg & 255].rgba;
              break;
            case 50331648:
              j$1 = (this.result.fg & 16777215) << 8 | 255;
              break;
            case 0:
            default:
              j$1 = this._themeService.colors.foreground.rgba;
          }
          j$1 = Te$1.blend(j$1, (this._coreBrowserService.isFocused ? J$1.selectionBackgroundOpaque : J$1.selectionInactiveBackgroundOpaque).rgba & 4294967040 | 128) >> 8 & 16777215;
        }
        me = true;
      }
    }
    this._decorationService.forEachDecorationAtCell(t, n, "top", (r8) => {
      r8.backgroundColorRGB && (z$1 = r8.backgroundColorRGB.rgba >> 8 & 16777215, ge$1 = true), r8.foregroundColorRGB && (j$1 = r8.foregroundColorRGB.rgba >> 8 & 16777215, me = true);
    }), ge$1 && (Mt$1 ? z$1 = e.bg & -16777216 & -134217729 | z$1 | 50331648 : z$1 = e.bg & -16777216 | z$1 | 50331648), me && (j$1 = e.fg & -16777216 & -67108865 | j$1 | 50331648), this.result.fg & 67108864 && (ge$1 && !me && ((this.result.bg & 50331648) === 0 ? j$1 = this.result.fg & -134217728 | J$1.background.rgba >> 8 & 16777215 & 16777215 | 50331648 : j$1 = this.result.fg & -134217728 | this.result.bg & 67108863, me = true), !ge$1 && me && ((this.result.fg & 50331648) === 0 ? z$1 = this.result.bg & -67108864 | J$1.foreground.rgba >> 8 & 16777215 & 16777215 | 50331648 : z$1 = this.result.bg & -67108864 | this.result.fg & 67108863, ge$1 = true)), J$1 = void 0, this.result.bg = ge$1 ? z$1 : this.result.bg, this.result.fg = me ? j$1 : this.result.fg, this.result.ext &= 536870911, this.result.ext |= Ti$1 << 29 & 3758096384;
  }
};
var gn$1 = 0.5, St$1 = cn$1 || dn$1 ? "bottom" : "ideographic";
var Hr = { "▀": [{ x: 0, y: 0, w: 8, h: 4 }], "▁": [{ x: 0, y: 7, w: 8, h: 1 }], "▂": [{ x: 0, y: 6, w: 8, h: 2 }], "▃": [{ x: 0, y: 5, w: 8, h: 3 }], "▄": [{ x: 0, y: 4, w: 8, h: 4 }], "▅": [{ x: 0, y: 3, w: 8, h: 5 }], "▆": [{ x: 0, y: 2, w: 8, h: 6 }], "▇": [{ x: 0, y: 1, w: 8, h: 7 }], "█": [{ x: 0, y: 0, w: 8, h: 8 }], "▉": [{ x: 0, y: 0, w: 7, h: 8 }], "▊": [{ x: 0, y: 0, w: 6, h: 8 }], "▋": [{ x: 0, y: 0, w: 5, h: 8 }], "▌": [{ x: 0, y: 0, w: 4, h: 8 }], "▍": [{ x: 0, y: 0, w: 3, h: 8 }], "▎": [{ x: 0, y: 0, w: 2, h: 8 }], "▏": [{ x: 0, y: 0, w: 1, h: 8 }], "▐": [{ x: 4, y: 0, w: 4, h: 8 }], "▔": [{ x: 0, y: 0, w: 8, h: 1 }], "▕": [{ x: 7, y: 0, w: 1, h: 8 }], "▖": [{ x: 0, y: 4, w: 4, h: 4 }], "▗": [{ x: 4, y: 4, w: 4, h: 4 }], "▘": [{ x: 0, y: 0, w: 4, h: 4 }], "▙": [{ x: 0, y: 0, w: 4, h: 8 }, { x: 0, y: 4, w: 8, h: 4 }], "▚": [{ x: 0, y: 0, w: 4, h: 4 }, { x: 4, y: 4, w: 4, h: 4 }], "▛": [{ x: 0, y: 0, w: 4, h: 8 }, { x: 4, y: 0, w: 4, h: 4 }], "▜": [{ x: 0, y: 0, w: 8, h: 4 }, { x: 4, y: 0, w: 4, h: 8 }], "▝": [{ x: 4, y: 0, w: 4, h: 4 }], "▞": [{ x: 4, y: 0, w: 4, h: 4 }, { x: 0, y: 4, w: 4, h: 4 }], "▟": [{ x: 4, y: 0, w: 4, h: 8 }, { x: 0, y: 4, w: 8, h: 4 }], "🭰": [{ x: 1, y: 0, w: 1, h: 8 }], "🭱": [{ x: 2, y: 0, w: 1, h: 8 }], "🭲": [{ x: 3, y: 0, w: 1, h: 8 }], "🭳": [{ x: 4, y: 0, w: 1, h: 8 }], "🭴": [{ x: 5, y: 0, w: 1, h: 8 }], "🭵": [{ x: 6, y: 0, w: 1, h: 8 }], "🭶": [{ x: 0, y: 1, w: 8, h: 1 }], "🭷": [{ x: 0, y: 2, w: 8, h: 1 }], "🭸": [{ x: 0, y: 3, w: 8, h: 1 }], "🭹": [{ x: 0, y: 4, w: 8, h: 1 }], "🭺": [{ x: 0, y: 5, w: 8, h: 1 }], "🭻": [{ x: 0, y: 6, w: 8, h: 1 }], "🭼": [{ x: 0, y: 0, w: 1, h: 8 }, { x: 0, y: 7, w: 8, h: 1 }], "🭽": [{ x: 0, y: 0, w: 1, h: 8 }, { x: 0, y: 0, w: 8, h: 1 }], "🭾": [{ x: 7, y: 0, w: 1, h: 8 }, { x: 0, y: 0, w: 8, h: 1 }], "🭿": [{ x: 7, y: 0, w: 1, h: 8 }, { x: 0, y: 7, w: 8, h: 1 }], "🮀": [{ x: 0, y: 0, w: 8, h: 1 }, { x: 0, y: 7, w: 8, h: 1 }], "🮁": [{ x: 0, y: 0, w: 8, h: 1 }, { x: 0, y: 2, w: 8, h: 1 }, { x: 0, y: 4, w: 8, h: 1 }, { x: 0, y: 7, w: 8, h: 1 }], "🮂": [{ x: 0, y: 0, w: 8, h: 2 }], "🮃": [{ x: 0, y: 0, w: 8, h: 3 }], "🮄": [{ x: 0, y: 0, w: 8, h: 5 }], "🮅": [{ x: 0, y: 0, w: 8, h: 6 }], "🮆": [{ x: 0, y: 0, w: 8, h: 7 }], "🮇": [{ x: 6, y: 0, w: 2, h: 8 }], "🮈": [{ x: 5, y: 0, w: 3, h: 8 }], "🮉": [{ x: 3, y: 0, w: 5, h: 8 }], "🮊": [{ x: 2, y: 0, w: 6, h: 8 }], "🮋": [{ x: 1, y: 0, w: 7, h: 8 }], "🮕": [{ x: 0, y: 0, w: 2, h: 2 }, { x: 4, y: 0, w: 2, h: 2 }, { x: 2, y: 2, w: 2, h: 2 }, { x: 6, y: 2, w: 2, h: 2 }, { x: 0, y: 4, w: 2, h: 2 }, { x: 4, y: 4, w: 2, h: 2 }, { x: 2, y: 6, w: 2, h: 2 }, { x: 6, y: 6, w: 2, h: 2 }], "🮖": [{ x: 2, y: 0, w: 2, h: 2 }, { x: 6, y: 0, w: 2, h: 2 }, { x: 0, y: 2, w: 2, h: 2 }, { x: 4, y: 2, w: 2, h: 2 }, { x: 2, y: 4, w: 2, h: 2 }, { x: 6, y: 4, w: 2, h: 2 }, { x: 0, y: 6, w: 2, h: 2 }, { x: 4, y: 6, w: 2, h: 2 }], "🮗": [{ x: 0, y: 2, w: 8, h: 2 }, { x: 0, y: 6, w: 8, h: 2 }] }, Wr$1 = { "░": [[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 0]], "▒": [[1, 0], [0, 0], [0, 1], [0, 0]], "▓": [[0, 1], [1, 1], [1, 0], [1, 1]] };
var Gr$1 = { "─": { 1: "M0,.5 L1,.5" }, "━": { 3: "M0,.5 L1,.5" }, "│": { 1: "M.5,0 L.5,1" }, "┃": { 3: "M.5,0 L.5,1" }, "┌": { 1: "M0.5,1 L.5,.5 L1,.5" }, "┏": { 3: "M0.5,1 L.5,.5 L1,.5" }, "┐": { 1: "M0,.5 L.5,.5 L.5,1" }, "┓": { 3: "M0,.5 L.5,.5 L.5,1" }, "└": { 1: "M.5,0 L.5,.5 L1,.5" }, "┗": { 3: "M.5,0 L.5,.5 L1,.5" }, "┘": { 1: "M.5,0 L.5,.5 L0,.5" }, "┛": { 3: "M.5,0 L.5,.5 L0,.5" }, "├": { 1: "M.5,0 L.5,1 M.5,.5 L1,.5" }, "┣": { 3: "M.5,0 L.5,1 M.5,.5 L1,.5" }, "┤": { 1: "M.5,0 L.5,1 M.5,.5 L0,.5" }, "┫": { 3: "M.5,0 L.5,1 M.5,.5 L0,.5" }, "┬": { 1: "M0,.5 L1,.5 M.5,.5 L.5,1" }, "┳": { 3: "M0,.5 L1,.5 M.5,.5 L.5,1" }, "┴": { 1: "M0,.5 L1,.5 M.5,.5 L.5,0" }, "┻": { 3: "M0,.5 L1,.5 M.5,.5 L.5,0" }, "┼": { 1: "M0,.5 L1,.5 M.5,0 L.5,1" }, "╋": { 3: "M0,.5 L1,.5 M.5,0 L.5,1" }, "╴": { 1: "M.5,.5 L0,.5" }, "╸": { 3: "M.5,.5 L0,.5" }, "╵": { 1: "M.5,.5 L.5,0" }, "╹": { 3: "M.5,.5 L.5,0" }, "╶": { 1: "M.5,.5 L1,.5" }, "╺": { 3: "M.5,.5 L1,.5" }, "╷": { 1: "M.5,.5 L.5,1" }, "╻": { 3: "M.5,.5 L.5,1" }, "═": { 1: (i8, e) => `M0,${0.5 - e} L1,${0.5 - e} M0,${0.5 + e} L1,${0.5 + e}` }, "║": { 1: (i8, e) => `M${0.5 - i8},0 L${0.5 - i8},1 M${0.5 + i8},0 L${0.5 + i8},1` }, "╒": { 1: (i8, e) => `M.5,1 L.5,${0.5 - e} L1,${0.5 - e} M.5,${0.5 + e} L1,${0.5 + e}` }, "╓": { 1: (i8, e) => `M${0.5 - i8},1 L${0.5 - i8},.5 L1,.5 M${0.5 + i8},.5 L${0.5 + i8},1` }, "╔": { 1: (i8, e) => `M1,${0.5 - e} L${0.5 - i8},${0.5 - e} L${0.5 - i8},1 M1,${0.5 + e} L${0.5 + i8},${0.5 + e} L${0.5 + i8},1` }, "╕": { 1: (i8, e) => `M0,${0.5 - e} L.5,${0.5 - e} L.5,1 M0,${0.5 + e} L.5,${0.5 + e}` }, "╖": { 1: (i8, e) => `M${0.5 + i8},1 L${0.5 + i8},.5 L0,.5 M${0.5 - i8},.5 L${0.5 - i8},1` }, "╗": { 1: (i8, e) => `M0,${0.5 + e} L${0.5 - i8},${0.5 + e} L${0.5 - i8},1 M0,${0.5 - e} L${0.5 + i8},${0.5 - e} L${0.5 + i8},1` }, "╘": { 1: (i8, e) => `M.5,0 L.5,${0.5 + e} L1,${0.5 + e} M.5,${0.5 - e} L1,${0.5 - e}` }, "╙": { 1: (i8, e) => `M1,.5 L${0.5 - i8},.5 L${0.5 - i8},0 M${0.5 + i8},.5 L${0.5 + i8},0` }, "╚": { 1: (i8, e) => `M1,${0.5 - e} L${0.5 + i8},${0.5 - e} L${0.5 + i8},0 M1,${0.5 + e} L${0.5 - i8},${0.5 + e} L${0.5 - i8},0` }, "╛": { 1: (i8, e) => `M0,${0.5 + e} L.5,${0.5 + e} L.5,0 M0,${0.5 - e} L.5,${0.5 - e}` }, "╜": { 1: (i8, e) => `M0,.5 L${0.5 + i8},.5 L${0.5 + i8},0 M${0.5 - i8},.5 L${0.5 - i8},0` }, "╝": { 1: (i8, e) => `M0,${0.5 - e} L${0.5 - i8},${0.5 - e} L${0.5 - i8},0 M0,${0.5 + e} L${0.5 + i8},${0.5 + e} L${0.5 + i8},0` }, "╞": { 1: (i8, e) => `M.5,0 L.5,1 M.5,${0.5 - e} L1,${0.5 - e} M.5,${0.5 + e} L1,${0.5 + e}` }, "╟": { 1: (i8, e) => `M${0.5 - i8},0 L${0.5 - i8},1 M${0.5 + i8},0 L${0.5 + i8},1 M${0.5 + i8},.5 L1,.5` }, "╠": { 1: (i8, e) => `M${0.5 - i8},0 L${0.5 - i8},1 M1,${0.5 + e} L${0.5 + i8},${0.5 + e} L${0.5 + i8},1 M1,${0.5 - e} L${0.5 + i8},${0.5 - e} L${0.5 + i8},0` }, "╡": { 1: (i8, e) => `M.5,0 L.5,1 M0,${0.5 - e} L.5,${0.5 - e} M0,${0.5 + e} L.5,${0.5 + e}` }, "╢": { 1: (i8, e) => `M0,.5 L${0.5 - i8},.5 M${0.5 - i8},0 L${0.5 - i8},1 M${0.5 + i8},0 L${0.5 + i8},1` }, "╣": { 1: (i8, e) => `M${0.5 + i8},0 L${0.5 + i8},1 M0,${0.5 + e} L${0.5 - i8},${0.5 + e} L${0.5 - i8},1 M0,${0.5 - e} L${0.5 - i8},${0.5 - e} L${0.5 - i8},0` }, "╤": { 1: (i8, e) => `M0,${0.5 - e} L1,${0.5 - e} M0,${0.5 + e} L1,${0.5 + e} M.5,${0.5 + e} L.5,1` }, "╥": { 1: (i8, e) => `M0,.5 L1,.5 M${0.5 - i8},.5 L${0.5 - i8},1 M${0.5 + i8},.5 L${0.5 + i8},1` }, "╦": { 1: (i8, e) => `M0,${0.5 - e} L1,${0.5 - e} M0,${0.5 + e} L${0.5 - i8},${0.5 + e} L${0.5 - i8},1 M1,${0.5 + e} L${0.5 + i8},${0.5 + e} L${0.5 + i8},1` }, "╧": { 1: (i8, e) => `M.5,0 L.5,${0.5 - e} M0,${0.5 - e} L1,${0.5 - e} M0,${0.5 + e} L1,${0.5 + e}` }, "╨": { 1: (i8, e) => `M0,.5 L1,.5 M${0.5 - i8},.5 L${0.5 - i8},0 M${0.5 + i8},.5 L${0.5 + i8},0` }, "╩": { 1: (i8, e) => `M0,${0.5 + e} L1,${0.5 + e} M0,${0.5 - e} L${0.5 - i8},${0.5 - e} L${0.5 - i8},0 M1,${0.5 - e} L${0.5 + i8},${0.5 - e} L${0.5 + i8},0` }, "╪": { 1: (i8, e) => `M.5,0 L.5,1 M0,${0.5 - e} L1,${0.5 - e} M0,${0.5 + e} L1,${0.5 + e}` }, "╫": { 1: (i8, e) => `M0,.5 L1,.5 M${0.5 - i8},0 L${0.5 - i8},1 M${0.5 + i8},0 L${0.5 + i8},1` }, "╬": { 1: (i8, e) => `M0,${0.5 + e} L${0.5 - i8},${0.5 + e} L${0.5 - i8},1 M1,${0.5 + e} L${0.5 + i8},${0.5 + e} L${0.5 + i8},1 M0,${0.5 - e} L${0.5 - i8},${0.5 - e} L${0.5 - i8},0 M1,${0.5 - e} L${0.5 + i8},${0.5 - e} L${0.5 + i8},0` }, "╱": { 1: "M1,0 L0,1" }, "╲": { 1: "M0,0 L1,1" }, "╳": { 1: "M1,0 L0,1 M0,0 L1,1" }, "╼": { 1: "M.5,.5 L0,.5", 3: "M.5,.5 L1,.5" }, "╽": { 1: "M.5,.5 L.5,0", 3: "M.5,.5 L.5,1" }, "╾": { 1: "M.5,.5 L1,.5", 3: "M.5,.5 L0,.5" }, "╿": { 1: "M.5,.5 L.5,1", 3: "M.5,.5 L.5,0" }, "┍": { 1: "M.5,.5 L.5,1", 3: "M.5,.5 L1,.5" }, "┎": { 1: "M.5,.5 L1,.5", 3: "M.5,.5 L.5,1" }, "┑": { 1: "M.5,.5 L.5,1", 3: "M.5,.5 L0,.5" }, "┒": { 1: "M.5,.5 L0,.5", 3: "M.5,.5 L.5,1" }, "┕": { 1: "M.5,.5 L.5,0", 3: "M.5,.5 L1,.5" }, "┖": { 1: "M.5,.5 L1,.5", 3: "M.5,.5 L.5,0" }, "┙": { 1: "M.5,.5 L.5,0", 3: "M.5,.5 L0,.5" }, "┚": { 1: "M.5,.5 L0,.5", 3: "M.5,.5 L.5,0" }, "┝": { 1: "M.5,0 L.5,1", 3: "M.5,.5 L1,.5" }, "┞": { 1: "M0.5,1 L.5,.5 L1,.5", 3: "M.5,.5 L.5,0" }, "┟": { 1: "M.5,0 L.5,.5 L1,.5", 3: "M.5,.5 L.5,1" }, "┠": { 1: "M.5,.5 L1,.5", 3: "M.5,0 L.5,1" }, "┡": { 1: "M.5,.5 L.5,1", 3: "M.5,0 L.5,.5 L1,.5" }, "┢": { 1: "M.5,.5 L.5,0", 3: "M0.5,1 L.5,.5 L1,.5" }, "┥": { 1: "M.5,0 L.5,1", 3: "M.5,.5 L0,.5" }, "┦": { 1: "M0,.5 L.5,.5 L.5,1", 3: "M.5,.5 L.5,0" }, "┧": { 1: "M.5,0 L.5,.5 L0,.5", 3: "M.5,.5 L.5,1" }, "┨": { 1: "M.5,.5 L0,.5", 3: "M.5,0 L.5,1" }, "┩": { 1: "M.5,.5 L.5,1", 3: "M.5,0 L.5,.5 L0,.5" }, "┪": { 1: "M.5,.5 L.5,0", 3: "M0,.5 L.5,.5 L.5,1" }, "┭": { 1: "M0.5,1 L.5,.5 L1,.5", 3: "M.5,.5 L0,.5" }, "┮": { 1: "M0,.5 L.5,.5 L.5,1", 3: "M.5,.5 L1,.5" }, "┯": { 1: "M.5,.5 L.5,1", 3: "M0,.5 L1,.5" }, "┰": { 1: "M0,.5 L1,.5", 3: "M.5,.5 L.5,1" }, "┱": { 1: "M.5,.5 L1,.5", 3: "M0,.5 L.5,.5 L.5,1" }, "┲": { 1: "M.5,.5 L0,.5", 3: "M0.5,1 L.5,.5 L1,.5" }, "┵": { 1: "M.5,0 L.5,.5 L1,.5", 3: "M.5,.5 L0,.5" }, "┶": { 1: "M.5,0 L.5,.5 L0,.5", 3: "M.5,.5 L1,.5" }, "┷": { 1: "M.5,.5 L.5,0", 3: "M0,.5 L1,.5" }, "┸": { 1: "M0,.5 L1,.5", 3: "M.5,.5 L.5,0" }, "┹": { 1: "M.5,.5 L1,.5", 3: "M.5,0 L.5,.5 L0,.5" }, "┺": { 1: "M.5,.5 L0,.5", 3: "M.5,0 L.5,.5 L1,.5" }, "┽": { 1: "M.5,0 L.5,1 M.5,.5 L1,.5", 3: "M.5,.5 L0,.5" }, "┾": { 1: "M.5,0 L.5,1 M.5,.5 L0,.5", 3: "M.5,.5 L1,.5" }, "┿": { 1: "M.5,0 L.5,1", 3: "M0,.5 L1,.5" }, "╀": { 1: "M0,.5 L1,.5 M.5,.5 L.5,1", 3: "M.5,.5 L.5,0" }, "╁": { 1: "M.5,.5 L.5,0 M0,.5 L1,.5", 3: "M.5,.5 L.5,1" }, "╂": { 1: "M0,.5 L1,.5", 3: "M.5,0 L.5,1" }, "╃": { 1: "M0.5,1 L.5,.5 L1,.5", 3: "M.5,0 L.5,.5 L0,.5" }, "╄": { 1: "M0,.5 L.5,.5 L.5,1", 3: "M.5,0 L.5,.5 L1,.5" }, "╅": { 1: "M.5,0 L.5,.5 L1,.5", 3: "M0,.5 L.5,.5 L.5,1" }, "╆": { 1: "M.5,0 L.5,.5 L0,.5", 3: "M0.5,1 L.5,.5 L1,.5" }, "╇": { 1: "M.5,.5 L.5,1", 3: "M.5,.5 L.5,0 M0,.5 L1,.5" }, "╈": { 1: "M.5,.5 L.5,0", 3: "M0,.5 L1,.5 M.5,.5 L.5,1" }, "╉": { 1: "M.5,.5 L1,.5", 3: "M.5,0 L.5,1 M.5,.5 L0,.5" }, "╊": { 1: "M.5,.5 L0,.5", 3: "M.5,0 L.5,1 M.5,.5 L1,.5" }, "╌": { 1: "M.1,.5 L.4,.5 M.6,.5 L.9,.5" }, "╍": { 3: "M.1,.5 L.4,.5 M.6,.5 L.9,.5" }, "┄": { 1: "M.0667,.5 L.2667,.5 M.4,.5 L.6,.5 M.7333,.5 L.9333,.5" }, "┅": { 3: "M.0667,.5 L.2667,.5 M.4,.5 L.6,.5 M.7333,.5 L.9333,.5" }, "┈": { 1: "M.05,.5 L.2,.5 M.3,.5 L.45,.5 M.55,.5 L.7,.5 M.8,.5 L.95,.5" }, "┉": { 3: "M.05,.5 L.2,.5 M.3,.5 L.45,.5 M.55,.5 L.7,.5 M.8,.5 L.95,.5" }, "╎": { 1: "M.5,.1 L.5,.4 M.5,.6 L.5,.9" }, "╏": { 3: "M.5,.1 L.5,.4 M.5,.6 L.5,.9" }, "┆": { 1: "M.5,.0667 L.5,.2667 M.5,.4 L.5,.6 M.5,.7333 L.5,.9333" }, "┇": { 3: "M.5,.0667 L.5,.2667 M.5,.4 L.5,.6 M.5,.7333 L.5,.9333" }, "┊": { 1: "M.5,.05 L.5,.2 M.5,.3 L.5,.45 L.5,.55 M.5,.7 L.5,.95" }, "┋": { 3: "M.5,.05 L.5,.2 M.5,.3 L.5,.45 L.5,.55 M.5,.7 L.5,.95" }, "╭": { 1: (i8, e) => `M.5,1 L.5,${0.5 + e / 0.15 * 0.5} C.5,${0.5 + e / 0.15 * 0.5},.5,.5,1,.5` }, "╮": { 1: (i8, e) => `M.5,1 L.5,${0.5 + e / 0.15 * 0.5} C.5,${0.5 + e / 0.15 * 0.5},.5,.5,0,.5` }, "╯": { 1: (i8, e) => `M.5,0 L.5,${0.5 - e / 0.15 * 0.5} C.5,${0.5 - e / 0.15 * 0.5},.5,.5,0,.5` }, "╰": { 1: (i8, e) => `M.5,0 L.5,${0.5 - e / 0.15 * 0.5} C.5,${0.5 - e / 0.15 * 0.5},.5,.5,1,.5` } };
var et = { "": { d: "M.3,1 L.03,1 L.03,.88 C.03,.82,.06,.78,.11,.73 C.15,.7,.2,.68,.28,.65 L.43,.6 C.49,.58,.53,.56,.56,.53 C.59,.5,.6,.47,.6,.43 L.6,.27 L.4,.27 L.69,.1 L.98,.27 L.78,.27 L.78,.46 C.78,.52,.76,.56,.72,.61 C.68,.66,.63,.67,.56,.7 L.48,.72 C.42,.74,.38,.76,.35,.78 C.32,.8,.31,.84,.31,.88 L.31,1 M.3,.5 L.03,.59 L.03,.09 L.3,.09 L.3,.655", type: 0 }, "": { d: "M.7,.4 L.7,.47 L.2,.47 L.2,.03 L.355,.03 L.355,.4 L.705,.4 M.7,.5 L.86,.5 L.86,.95 L.69,.95 L.44,.66 L.46,.86 L.46,.95 L.3,.95 L.3,.49 L.46,.49 L.71,.78 L.69,.565 L.69,.5", type: 0 }, "": { d: "M.25,.94 C.16,.94,.11,.92,.11,.87 L.11,.53 C.11,.48,.15,.455,.23,.45 L.23,.3 C.23,.25,.26,.22,.31,.19 C.36,.16,.43,.15,.51,.15 C.59,.15,.66,.16,.71,.19 C.77,.22,.79,.26,.79,.3 L.79,.45 C.87,.45,.91,.48,.91,.53 L.91,.87 C.91,.92,.86,.94,.77,.94 L.24,.94 M.53,.2 C.49,.2,.45,.21,.42,.23 C.39,.25,.38,.27,.38,.3 L.38,.45 L.68,.45 L.68,.3 C.68,.27,.67,.25,.64,.23 C.61,.21,.58,.2,.53,.2 M.58,.82 L.58,.66 C.63,.65,.65,.63,.65,.6 C.65,.58,.64,.57,.61,.56 C.58,.55,.56,.54,.52,.54 C.48,.54,.46,.55,.43,.56 C.4,.57,.39,.59,.39,.6 C.39,.63,.41,.64,.46,.66 L.46,.82 L.57,.82", type: 0 }, "": { d: "M0,0 L1,.5 L0,1", type: 0, rightPadding: 2 }, "": { d: "M-1,-.5 L1,.5 L-1,1.5", type: 1, leftPadding: 1, rightPadding: 1 }, "": { d: "M1,0 L0,.5 L1,1", type: 0, leftPadding: 2 }, "": { d: "M2,-.5 L0,.5 L2,1.5", type: 1, leftPadding: 1, rightPadding: 1 }, "": { d: "M0,0 L0,1 C0.552,1,1,0.776,1,.5 C1,0.224,0.552,0,0,0", type: 0, rightPadding: 1 }, "": { d: "M.2,1 C.422,1,.8,.826,.78,.5 C.8,.174,0.422,0,.2,0", type: 1, rightPadding: 1 }, "": { d: "M1,0 L1,1 C0.448,1,0,0.776,0,.5 C0,0.224,0.448,0,1,0", type: 0, leftPadding: 1 }, "": { d: "M.8,1 C0.578,1,0.2,.826,.22,.5 C0.2,0.174,0.578,0,0.8,0", type: 1, leftPadding: 1 }, "": { d: "M-.5,-.5 L1.5,1.5 L-.5,1.5", type: 0 }, "": { d: "M-.5,-.5 L1.5,1.5", type: 1, leftPadding: 1, rightPadding: 1 }, "": { d: "M1.5,-.5 L-.5,1.5 L1.5,1.5", type: 0 }, "": { d: "M1.5,-.5 L-.5,1.5 L-.5,-.5", type: 0 }, "": { d: "M1.5,-.5 L-.5,1.5", type: 1, leftPadding: 1, rightPadding: 1 }, "": { d: "M-.5,-.5 L1.5,1.5 L1.5,-.5", type: 0 } };
et[""] = et[""];
et[""] = et[""];
function yn$1(i8, e, t, n, s15, o2, r8, a) {
  let l2 = Hr[e];
  if (l2) return $r$1(i8, l2, t, n, s15, o2), true;
  let u = Wr$1[e];
  if (u) return Kr$1(i8, u, t, n, s15, o2), true;
  let c = Gr$1[e];
  if (c) return Vr$1(i8, c, t, n, s15, o2, a), true;
  let d = et[e];
  return d ? (Cr(i8, d, t, n, s15, o2, r8, a), true) : false;
}
function $r$1(i8, e, t, n, s15, o2) {
  for (let r8 = 0; r8 < e.length; r8++) {
    let a = e[r8], l2 = s15 / 8, u = o2 / 8;
    i8.fillRect(t + a.x * l2, n + a.y * u, a.w * l2, a.h * u);
  }
}
var xn$1 = /* @__PURE__ */ new Map();
function Kr$1(i8, e, t, n, s15, o2) {
  let r8 = xn$1.get(e);
  r8 || (r8 = /* @__PURE__ */ new Map(), xn$1.set(e, r8));
  let a = i8.fillStyle;
  if (typeof a != "string") throw new Error(`Unexpected fillStyle type "${a}"`);
  let l2 = r8.get(a);
  if (!l2) {
    let u = e[0].length, c = e.length, d = i8.canvas.ownerDocument.createElement("canvas");
    d.width = u, d.height = c;
    let h2 = F$1(d.getContext("2d")), f = new ImageData(u, c), I2, L3, M3, q2;
    if (a.startsWith("#")) I2 = parseInt(a.slice(1, 3), 16), L3 = parseInt(a.slice(3, 5), 16), M3 = parseInt(a.slice(5, 7), 16), q2 = a.length > 7 && parseInt(a.slice(7, 9), 16) || 1;
    else if (a.startsWith("rgba")) [I2, L3, M3, q2] = a.substring(5, a.length - 1).split(",").map((S2) => parseFloat(S2));
    else throw new Error(`Unexpected fillStyle color format "${a}" when drawing pattern glyph`);
    for (let S2 = 0; S2 < c; S2++) for (let W2 = 0; W2 < u; W2++) f.data[(S2 * u + W2) * 4] = I2, f.data[(S2 * u + W2) * 4 + 1] = L3, f.data[(S2 * u + W2) * 4 + 2] = M3, f.data[(S2 * u + W2) * 4 + 3] = e[S2][W2] * (q2 * 255);
    h2.putImageData(f, 0, 0), l2 = F$1(i8.createPattern(d, null)), r8.set(a, l2);
  }
  i8.fillStyle = l2, i8.fillRect(t, n, s15, o2);
}
function Vr$1(i8, e, t, n, s15, o2, r8) {
  i8.strokeStyle = i8.fillStyle;
  for (let [a, l2] of Object.entries(e)) {
    i8.beginPath(), i8.lineWidth = r8 * Number.parseInt(a);
    let u;
    if (typeof l2 == "function") {
      let d = 0.15 / o2 * s15;
      u = l2(0.15, d);
    } else u = l2;
    for (let c of u.split(" ")) {
      let d = c[0], h2 = In$1[d];
      if (!h2) {
        console.error(`Could not find drawing instructions for "${d}"`);
        continue;
      }
      let f = c.substring(1).split(",");
      !f[0] || !f[1] || h2(i8, Ln$1(f, s15, o2, t, n, true, r8));
    }
    i8.stroke(), i8.closePath();
  }
}
function Cr(i8, e, t, n, s15, o2, r8, a) {
  let l2 = new Path2D();
  l2.rect(t, n, s15, o2), i8.clip(l2), i8.beginPath();
  let u = r8 / 12;
  i8.lineWidth = a * u;
  for (let c of e.d.split(" ")) {
    let d = c[0], h2 = In$1[d];
    if (!h2) {
      console.error(`Could not find drawing instructions for "${d}"`);
      continue;
    }
    let f = c.substring(1).split(",");
    !f[0] || !f[1] || h2(i8, Ln$1(f, s15, o2, t, n, false, a, (e.leftPadding ?? 0) * (u / 2), (e.rightPadding ?? 0) * (u / 2)));
  }
  e.type === 1 ? (i8.strokeStyle = i8.fillStyle, i8.stroke()) : i8.fill(), i8.closePath();
}
function En$1(i8, e, t = 0) {
  return Math.max(Math.min(i8, e), t);
}
var In$1 = { C: (i8, e) => i8.bezierCurveTo(e[0], e[1], e[2], e[3], e[4], e[5]), L: (i8, e) => i8.lineTo(e[0], e[1]), M: (i8, e) => i8.moveTo(e[0], e[1]) };
function Ln$1(i8, e, t, n, s15, o2, r8, a = 0, l2 = 0) {
  let u = i8.map((c) => parseFloat(c) || parseInt(c));
  if (u.length < 2) throw new Error("Too few arguments for instruction");
  for (let c = 0; c < u.length; c += 2) u[c] *= e - a * r8 - l2 * r8, o2 && u[c] !== 0 && (u[c] = En$1(Math.round(u[c] + 0.5) - 0.5, e, 0)), u[c] += n + a * r8;
  for (let c = 1; c < u.length; c += 2) u[c] *= t, o2 && u[c] !== 0 && (u[c] = En$1(Math.round(u[c] + 0.5) - 0.5, t, 0)), u[c] += s15;
  return u;
}
var Ot$1 = class Ot {
  constructor() {
    this._data = {};
  }
  set(e, t, n) {
    this._data[e] || (this._data[e] = {}), this._data[e][t] = n;
  }
  get(e, t) {
    return this._data[e] ? this._data[e][t] : void 0;
  }
  clear() {
    this._data = {};
  }
}, tt = class {
  constructor() {
    this._data = new Ot$1();
  }
  set(e, t, n, s15, o2) {
    this._data.get(e, t) || this._data.set(e, t, new Ot$1()), this._data.get(e, t).set(n, s15, o2);
  }
  get(e, t, n, s15) {
    var _a2;
    return (_a2 = this._data.get(e, t)) == null ? void 0 : _a2.get(n, s15);
  }
  clear() {
    this._data.clear();
  }
};
var Ft = class {
  constructor() {
    this._tasks = [];
    this._i = 0;
  }
  enqueue(e) {
    this._tasks.push(e), this._start();
  }
  flush() {
    for (; this._i < this._tasks.length; ) this._tasks[this._i]() || this._i++;
    this.clear();
  }
  clear() {
    this._idleCallback && (this._cancelCallback(this._idleCallback), this._idleCallback = void 0), this._i = 0, this._tasks.length = 0;
  }
  _start() {
    this._idleCallback || (this._idleCallback = this._requestCallback(this._process.bind(this)));
  }
  _process(e) {
    this._idleCallback = void 0;
    let t = 0, n = 0, s15 = e.timeRemaining(), o2 = 0;
    for (; this._i < this._tasks.length; ) {
      if (t = performance.now(), this._tasks[this._i]() || this._i++, t = Math.max(1, performance.now() - t), n = Math.max(t, n), o2 = e.timeRemaining(), n * 1.5 > o2) {
        s15 - t < -20 && console.warn(`task queue exceeded allotted deadline by ${Math.abs(Math.round(s15 - t))}ms`), this._start();
        return;
      }
      s15 = o2;
    }
    this.clear();
  }
}, gi$1 = class gi extends Ft {
  _requestCallback(e) {
    return setTimeout(() => e(this._createDeadline(16)));
  }
  _cancelCallback(e) {
    clearTimeout(e);
  }
  _createDeadline(e) {
    let t = performance.now() + e;
    return { timeRemaining: () => Math.max(0, t - performance.now()) };
  }
}, xi$1 = class xi extends Ft {
  _requestCallback(e) {
    return requestIdleCallback(e);
  }
  _cancelCallback(e) {
    cancelIdleCallback(e);
  }
}, wn$1 = !Lt$1 && "requestIdleCallback" in window ? xi$1 : gi$1;
var he$1 = class i2 {
  constructor() {
    this.fg = 0;
    this.bg = 0;
    this.extended = new it();
  }
  static toColorRGB(e) {
    return [e >>> 16 & 255, e >>> 8 & 255, e & 255];
  }
  static fromColorRGB(e) {
    return (e[0] & 255) << 16 | (e[1] & 255) << 8 | e[2] & 255;
  }
  clone() {
    let e = new i2();
    return e.fg = this.fg, e.bg = this.bg, e.extended = this.extended.clone(), e;
  }
  isInverse() {
    return this.fg & 67108864;
  }
  isBold() {
    return this.fg & 134217728;
  }
  isUnderline() {
    return this.hasExtendedAttrs() && this.extended.underlineStyle !== 0 ? 1 : this.fg & 268435456;
  }
  isBlink() {
    return this.fg & 536870912;
  }
  isInvisible() {
    return this.fg & 1073741824;
  }
  isItalic() {
    return this.bg & 67108864;
  }
  isDim() {
    return this.bg & 134217728;
  }
  isStrikethrough() {
    return this.fg & 2147483648;
  }
  isProtected() {
    return this.bg & 536870912;
  }
  isOverline() {
    return this.bg & 1073741824;
  }
  getFgColorMode() {
    return this.fg & 50331648;
  }
  getBgColorMode() {
    return this.bg & 50331648;
  }
  isFgRGB() {
    return (this.fg & 50331648) === 50331648;
  }
  isBgRGB() {
    return (this.bg & 50331648) === 50331648;
  }
  isFgPalette() {
    return (this.fg & 50331648) === 16777216 || (this.fg & 50331648) === 33554432;
  }
  isBgPalette() {
    return (this.bg & 50331648) === 16777216 || (this.bg & 50331648) === 33554432;
  }
  isFgDefault() {
    return (this.fg & 50331648) === 0;
  }
  isBgDefault() {
    return (this.bg & 50331648) === 0;
  }
  isAttributeDefault() {
    return this.fg === 0 && this.bg === 0;
  }
  getFgColor() {
    switch (this.fg & 50331648) {
      case 16777216:
      case 33554432:
        return this.fg & 255;
      case 50331648:
        return this.fg & 16777215;
      default:
        return -1;
    }
  }
  getBgColor() {
    switch (this.bg & 50331648) {
      case 16777216:
      case 33554432:
        return this.bg & 255;
      case 50331648:
        return this.bg & 16777215;
      default:
        return -1;
    }
  }
  hasExtendedAttrs() {
    return this.bg & 268435456;
  }
  updateExtended() {
    this.extended.isEmpty() ? this.bg &= -268435457 : this.bg |= 268435456;
  }
  getUnderlineColor() {
    if (this.bg & 268435456 && ~this.extended.underlineColor) switch (this.extended.underlineColor & 50331648) {
      case 16777216:
      case 33554432:
        return this.extended.underlineColor & 255;
      case 50331648:
        return this.extended.underlineColor & 16777215;
      default:
        return this.getFgColor();
    }
    return this.getFgColor();
  }
  getUnderlineColorMode() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? this.extended.underlineColor & 50331648 : this.getFgColorMode();
  }
  isUnderlineColorRGB() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 50331648 : this.isFgRGB();
  }
  isUnderlineColorPalette() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 16777216 || (this.extended.underlineColor & 50331648) === 33554432 : this.isFgPalette();
  }
  isUnderlineColorDefault() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 0 : this.isFgDefault();
  }
  getUnderlineStyle() {
    return this.fg & 268435456 ? this.bg & 268435456 ? this.extended.underlineStyle : 1 : 0;
  }
  getUnderlineVariantOffset() {
    return this.extended.underlineVariantOffset;
  }
}, it = class i3 {
  constructor(e = 0, t = 0) {
    this._ext = 0;
    this._urlId = 0;
    this._ext = e, this._urlId = t;
  }
  get ext() {
    return this._urlId ? this._ext & -469762049 | this.underlineStyle << 26 : this._ext;
  }
  set ext(e) {
    this._ext = e;
  }
  get underlineStyle() {
    return this._urlId ? 5 : (this._ext & 469762048) >> 26;
  }
  set underlineStyle(e) {
    this._ext &= -469762049, this._ext |= e << 26 & 469762048;
  }
  get underlineColor() {
    return this._ext & 67108863;
  }
  set underlineColor(e) {
    this._ext &= -67108864, this._ext |= e & 67108863;
  }
  get urlId() {
    return this._urlId;
  }
  set urlId(e) {
    this._urlId = e;
  }
  get underlineVariantOffset() {
    let e = (this._ext & 3758096384) >> 29;
    return e < 0 ? e ^ 4294967288 : e;
  }
  set underlineVariantOffset(e) {
    this._ext &= 536870911, this._ext |= e << 29 & 3758096384;
  }
  clone() {
    return new i3(this._ext, this._urlId);
  }
  isEmpty() {
    return this.underlineStyle === 0 && this._urlId === 0;
  }
};
var zr$1 = globalThis.performance && typeof globalThis.performance.now == "function", kt$1 = class i4 {
  static create(e) {
    return new i4(e);
  }
  constructor(e) {
    this._now = zr$1 && e === false ? Date.now : globalThis.performance.now.bind(globalThis.performance), this._startTime = this._now(), this._stopTime = -1;
  }
  stop() {
    this._stopTime = this._now();
  }
  reset() {
    this._startTime = this._now(), this._stopTime = -1;
  }
  elapsed() {
    return this._stopTime !== -1 ? this._stopTime - this._startTime : this._now() - this._startTime;
  }
};
var ee$1;
((se3) => {
  se3.None = () => B$1.None;
  function t(v3, p) {
    return h2(v3, () => {
    }, 0, void 0, true, void 0, p);
  }
  se3.defer = t;
  function n(v3) {
    return (p, g2 = null, b2) => {
      let m2 = false, _3;
      return _3 = v3((T) => {
        if (!m2) return _3 ? _3.dispose() : m2 = true, p.call(g2, T);
      }, null, b2), m2 && _3.dispose(), _3;
    };
  }
  se3.once = n;
  function s15(v3, p, g2) {
    return c((b2, m2 = null, _3) => v3((T) => b2.call(m2, p(T)), null, _3), g2);
  }
  se3.map = s15;
  function o2(v3, p, g2) {
    return c((b2, m2 = null, _3) => v3((T) => {
      p(T), b2.call(m2, T);
    }, null, _3), g2);
  }
  se3.forEach = o2;
  function r8(v3, p, g2) {
    return c((b2, m2 = null, _3) => v3((T) => p(T) && b2.call(m2, T), null, _3), g2);
  }
  se3.filter = r8;
  function a(v3) {
    return v3;
  }
  se3.signal = a;
  function l2(...v3) {
    return (p, g2 = null, b2) => {
      let m2 = It$1(...v3.map((_3) => _3((T) => p.call(g2, T))));
      return d(m2, b2);
    };
  }
  se3.any = l2;
  function u(v3, p, g2, b2) {
    let m2 = g2;
    return s15(v3, (_3) => (m2 = p(m2, _3), m2), b2);
  }
  se3.reduce = u;
  function c(v3, p) {
    let g2, b2 = { onWillAddFirstListener() {
      g2 = v3(m2.fire, m2);
    }, onDidRemoveLastListener() {
      g2 == null ? void 0 : g2.dispose();
    } };
    let m2 = new D$1(b2);
    return p == null ? void 0 : p.add(m2), m2.event;
  }
  function d(v3, p) {
    return p instanceof Array ? p.push(v3) : p && p.add(v3), v3;
  }
  function h2(v3, p, g2 = 100, b2 = false, m2 = false, _3, T) {
    let x, R, $2, P3 = 0, de3, Re3 = { leakWarningThreshold: _3, onWillAddFirstListener() {
      x = v3((ie3) => {
        P3++, R = p(R, ie3), b2 && !$2 && (oe.fire(R), R = void 0), de3 = () => {
          let N2 = R;
          R = void 0, $2 = void 0, (!b2 || P3 > 1) && oe.fire(N2), P3 = 0;
        }, typeof g2 == "number" ? (clearTimeout($2), $2 = setTimeout(de3, g2)) : $2 === void 0 && ($2 = 0, queueMicrotask(de3));
      });
    }, onWillRemoveListener() {
      m2 && P3 > 0 && (de3 == null ? void 0 : de3());
    }, onDidRemoveLastListener() {
      de3 = void 0, x.dispose();
    } };
    let oe = new D$1(Re3);
    return T == null ? void 0 : T.add(oe), oe.event;
  }
  se3.debounce = h2;
  function f(v3, p = 0, g2) {
    return se3.debounce(v3, (b2, m2) => b2 ? (b2.push(m2), b2) : [m2], p, void 0, true, void 0, g2);
  }
  se3.accumulate = f;
  function I2(v3, p = (b2, m2) => b2 === m2, g2) {
    let b2 = true, m2;
    return r8(v3, (_3) => {
      let T = b2 || !p(_3, m2);
      return b2 = false, m2 = _3, T;
    }, g2);
  }
  se3.latch = I2;
  function L3(v3, p, g2) {
    return [se3.filter(v3, p, g2), se3.filter(v3, (b2) => !p(b2), g2)];
  }
  se3.split = L3;
  function M3(v3, p = false, g2 = [], b2) {
    let m2 = g2.slice(), _3 = v3((R) => {
      m2 ? m2.push(R) : x.fire(R);
    });
    b2 && b2.add(_3);
    let T = () => {
      m2 == null ? void 0 : m2.forEach((R) => x.fire(R)), m2 = null;
    }, x = new D$1({ onWillAddFirstListener() {
      _3 || (_3 = v3((R) => x.fire(R)), b2 && b2.add(_3));
    }, onDidAddFirstListener() {
      m2 && (p ? setTimeout(T) : T());
    }, onDidRemoveLastListener() {
      _3 && _3.dispose(), _3 = null;
    } });
    return b2 && b2.add(x), x.event;
  }
  se3.buffer = M3;
  function q2(v3, p) {
    return (b2, m2, _3) => {
      let T = p(new W2());
      return v3(function(x) {
        let R = T.evaluate(x);
        R !== S2 && b2.call(m2, R);
      }, void 0, _3);
    };
  }
  se3.chain = q2;
  let S2 = Symbol("HaltChainable");
  class W2 {
    constructor() {
      this.steps = [];
    }
    map(p) {
      return this.steps.push(p), this;
    }
    forEach(p) {
      return this.steps.push((g2) => (p(g2), g2)), this;
    }
    filter(p) {
      return this.steps.push((g2) => p(g2) ? g2 : S2), this;
    }
    reduce(p, g2) {
      let b2 = g2;
      return this.steps.push((m2) => (b2 = p(b2, m2), b2)), this;
    }
    latch(p = (g2, b2) => g2 === b2) {
      let g2 = true, b2;
      return this.steps.push((m2) => {
        let _3 = g2 || !p(m2, b2);
        return g2 = false, b2 = m2, _3 ? m2 : S2;
      }), this;
    }
    evaluate(p) {
      for (let g2 of this.steps) if (p = g2(p), p === S2) break;
      return p;
    }
  }
  function E(v3, p, g2 = (b2) => b2) {
    let b2 = (...x) => T.fire(g2(...x)), m2 = () => v3.on(p, b2), _3 = () => v3.removeListener(p, b2), T = new D$1({ onWillAddFirstListener: m2, onDidRemoveLastListener: _3 });
    return T.event;
  }
  se3.fromNodeEventEmitter = E;
  function y(v3, p, g2 = (b2) => b2) {
    let b2 = (...x) => T.fire(g2(...x)), m2 = () => v3.addEventListener(p, b2), _3 = () => v3.removeEventListener(p, b2), T = new D$1({ onWillAddFirstListener: m2, onDidRemoveLastListener: _3 });
    return T.event;
  }
  se3.fromDOMEventEmitter = y;
  function w2(v3) {
    return new Promise((p) => n(v3)(p));
  }
  se3.toPromise = w2;
  function G4(v3) {
    let p = new D$1();
    return v3.then((g2) => {
      p.fire(g2);
    }, () => {
      p.fire(void 0);
    }).finally(() => {
      p.dispose();
    }), p.event;
  }
  se3.fromPromise = G4;
  function ue2(v3, p) {
    return v3((g2) => p.fire(g2));
  }
  se3.forward = ue2;
  function Se2(v3, p, g2) {
    return p(g2), v3((b2) => p(b2));
  }
  se3.runAndSubscribe = Se2;
  class ce2 {
    constructor(p, g2) {
      this._observable = p;
      this._counter = 0;
      this._hasChanged = false;
      let b2 = { onWillAddFirstListener: () => {
        p.addObserver(this);
      }, onDidRemoveLastListener: () => {
        p.removeObserver(this);
      } };
      this.emitter = new D$1(b2), g2 && g2.add(this.emitter);
    }
    beginUpdate(p) {
      this._counter++;
    }
    handlePossibleChange(p) {
    }
    handleChange(p, g2) {
      this._hasChanged = true;
    }
    endUpdate(p) {
      this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
    }
  }
  function we3(v3, p) {
    return new ce2(v3, p).emitter.event;
  }
  se3.fromObservable = we3;
  function A2(v3) {
    return (p, g2, b2) => {
      let m2 = 0, _3 = false, T = { beginUpdate() {
        m2++;
      }, endUpdate() {
        m2--, m2 === 0 && (v3.reportChanges(), _3 && (_3 = false, p.call(g2)));
      }, handlePossibleChange() {
      }, handleChange() {
        _3 = true;
      } };
      v3.addObserver(T), v3.reportChanges();
      let x = { dispose() {
        v3.removeObserver(T);
      } };
      return b2 instanceof fe$1 ? b2.add(x) : Array.isArray(b2) && b2.push(x), x;
    };
  }
  se3.fromObservableLight = A2;
})(ee$1 || (ee$1 = {}));
var We$1 = class We2 {
  constructor(e) {
    this.listenerCount = 0;
    this.invocationCount = 0;
    this.elapsedOverall = 0;
    this.durations = [];
    this.name = `${e}_${We2._idPool++}`, We2.all.add(this);
  }
  start(e) {
    this._stopWatch = new kt$1(), this.listenerCount = e;
  }
  stop() {
    if (this._stopWatch) {
      let e = this._stopWatch.elapsed();
      this.durations.push(e), this.elapsedOverall += e, this.invocationCount += 1, this._stopWatch = void 0;
    }
  }
};
We$1.all = /* @__PURE__ */ new Set(), We$1._idPool = 0;
var Ei$1 = We$1, Mn$1 = -1;
var Bt$1 = class Bt {
  constructor(e, t, n = (Bt._idPool++).toString(16).padStart(3, "0")) {
    this._errorHandler = e;
    this.threshold = t;
    this.name = n;
    this._warnCountdown = 0;
  }
  dispose() {
    var _a2;
    (_a2 = this._stacks) == null ? void 0 : _a2.clear();
  }
  check(e, t) {
    let n = this.threshold;
    if (n <= 0 || t < n) return;
    this._stacks || (this._stacks = /* @__PURE__ */ new Map());
    let s15 = this._stacks.get(e.value) || 0;
    if (this._stacks.set(e.value, s15 + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
      this._warnCountdown = n * 0.5;
      let [o2, r8] = this.getMostFrequentStack(), a = `[${this.name}] potential listener LEAK detected, having ${t} listeners already. MOST frequent listener (${r8}):`;
      console.warn(a), console.warn(o2);
      let l2 = new Ii$1(a, o2);
      this._errorHandler(l2);
    }
    return () => {
      let o2 = this._stacks.get(e.value) || 0;
      this._stacks.set(e.value, o2 - 1);
    };
  }
  getMostFrequentStack() {
    if (!this._stacks) return;
    let e, t = 0;
    for (let [n, s15] of this._stacks) (!e || t < s15) && (e = [n, s15], t = s15);
    return e;
  }
};
Bt$1._idPool = 1;
var yi$1 = Bt$1, nt$1 = class i5 {
  constructor(e) {
    this.value = e;
  }
  static create() {
    let e = new Error();
    return new i5(e.stack ?? "");
  }
  print() {
    console.warn(this.value.split(`
`).slice(2).join(`
`));
  }
}, Ii$1 = class Ii extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerLeakError", this.stack = t;
  }
}, Li$1 = class Li extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerRefusalError", this.stack = t;
  }
}, Xr$1 = 0, Ge = class {
  constructor(e) {
    this.value = e;
    this.id = Xr$1++;
  }
}, Yr$1 = 2, Pt$1;
var D$1 = class D {
  constructor(e) {
    var _a2, _b2, _c3, _d2;
    this._size = 0;
    this._options = e, this._leakageMon = ((_a2 = this._options) == null ? void 0 : _a2.leakWarningThreshold) ? new yi$1((e == null ? void 0 : e.onListenerError) ?? Pe, ((_b2 = this._options) == null ? void 0 : _b2.leakWarningThreshold) ?? Mn$1) : void 0, this._perfMon = ((_c3 = this._options) == null ? void 0 : _c3._profName) ? new Ei$1(this._options._profName) : void 0, this._deliveryQueue = (_d2 = this._options) == null ? void 0 : _d2.deliveryQueue;
  }
  dispose() {
    var _a2, _b2, _c3, _d2;
    if (!this._disposed) {
      if (this._disposed = true, ((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) === this && this._deliveryQueue.reset(), this._listeners) {
        this._listeners = void 0, this._size = 0;
      }
      (_c3 = (_b2 = this._options) == null ? void 0 : _b2.onDidRemoveLastListener) == null ? void 0 : _c3.call(_b2), (_d2 = this._leakageMon) == null ? void 0 : _d2.dispose();
    }
  }
  get event() {
    return this._event ?? (this._event = (e, t, n) => {
      var _a2, _b2, _c3, _d2, _e4;
      if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
        let l2 = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
        console.warn(l2);
        let u = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], c = new Li$1(`${l2}. HINT: Stack shows most frequent listener (${u[1]}-times)`, u[0]);
        return (((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || Pe)(c), B$1.None;
      }
      if (this._disposed) return B$1.None;
      t && (e = e.bind(t));
      let s15 = new Ge(e), o2;
      this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (s15.stack = nt$1.create(), o2 = this._leakageMon.check(s15.stack, this._size + 1)), this._listeners ? this._listeners instanceof Ge ? (this._deliveryQueue ?? (this._deliveryQueue = new wi()), this._listeners = [this._listeners, s15]) : this._listeners.push(s15) : ((_c3 = (_b2 = this._options) == null ? void 0 : _b2.onWillAddFirstListener) == null ? void 0 : _c3.call(_b2, this), this._listeners = s15, (_e4 = (_d2 = this._options) == null ? void 0 : _d2.onDidAddFirstListener) == null ? void 0 : _e4.call(_d2, this)), this._size++;
      let a = O(() => {
        o2 == null ? void 0 : o2(), this._removeListener(s15);
      });
      if (n instanceof fe$1 ? n.add(a) : Array.isArray(n) && n.push(a), Pt$1) ;
      return a;
    }), this._event;
  }
  _removeListener(e) {
    var _a2, _b2, _c3, _d2;
    if ((_b2 = (_a2 = this._options) == null ? void 0 : _a2.onWillRemoveListener) == null ? void 0 : _b2.call(_a2, this), !this._listeners) return;
    if (this._size === 1) {
      this._listeners = void 0, (_d2 = (_c3 = this._options) == null ? void 0 : _c3.onDidRemoveLastListener) == null ? void 0 : _d2.call(_c3, this), this._size = 0;
      return;
    }
    let t = this._listeners, n = t.indexOf(e);
    if (n === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
    this._size--, t[n] = void 0;
    let s15 = this._deliveryQueue.current === this;
    if (this._size * Yr$1 <= t.length) {
      let o2 = 0;
      for (let r8 = 0; r8 < t.length; r8++) t[r8] ? t[o2++] = t[r8] : s15 && (this._deliveryQueue.end--, o2 < this._deliveryQueue.i && this._deliveryQueue.i--);
      t.length = o2;
    }
  }
  _deliver(e, t) {
    var _a2;
    if (!e) return;
    let n = ((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || Pe;
    if (!n) {
      e.value(t);
      return;
    }
    try {
      e.value(t);
    } catch (s15) {
      n(s15);
    }
  }
  _deliverQueue(e) {
    let t = e.current._listeners;
    for (; e.i < e.end; ) this._deliver(t[e.i++], e.value);
    e.reset();
  }
  fire(e) {
    var _a2, _b2, _c3, _d2;
    if (((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) && (this._deliverQueue(this._deliveryQueue), (_b2 = this._perfMon) == null ? void 0 : _b2.stop()), (_c3 = this._perfMon) == null ? void 0 : _c3.start(this._size), this._listeners) if (this._listeners instanceof Ge) this._deliver(this._listeners, e);
    else {
      let t = this._deliveryQueue;
      t.enqueue(this, e, this._listeners.length), this._deliverQueue(t);
    }
    (_d2 = this._perfMon) == null ? void 0 : _d2.stop();
  }
  hasListeners() {
    return this._size > 0;
  }
};
var wi = class {
  constructor() {
    this.i = -1;
    this.end = 0;
  }
  enqueue(e, t, n) {
    this.i = 0, this.end = n, this.current = e, this.value = t;
  }
  reset() {
    this.i = this.end, this.current = void 0, this.value = void 0;
  }
};
var An = { texturePage: 0, texturePosition: { x: 0, y: 0 }, texturePositionClipSpace: { x: 0, y: 0 }, offset: { x: 0, y: 0 }, size: { x: 0, y: 0 }, sizeClipSpace: { x: 0, y: 0 } }, rt$1 = 2;
var st$1, ae$1 = class i6 {
  constructor(e, t, n) {
    this._document = e;
    this._config = t;
    this._unicodeService = n;
    this._didWarmUp = false;
    this._cacheMap = new tt();
    this._cacheMapCombined = new tt();
    this._pages = [];
    this._activePages = [];
    this._workBoundingBox = { top: 0, left: 0, bottom: 0, right: 0 };
    this._workAttributeData = new he$1();
    this._textureSize = 512;
    this._onAddTextureAtlasCanvas = new D$1();
    this.onAddTextureAtlasCanvas = this._onAddTextureAtlasCanvas.event;
    this._onRemoveTextureAtlasCanvas = new D$1();
    this.onRemoveTextureAtlasCanvas = this._onRemoveTextureAtlasCanvas.event;
    this._requestClearModel = false;
    this._createNewPage(), this._tmpCanvas = Sn$1(e, this._config.deviceCellWidth * 4 + rt$1 * 2, this._config.deviceCellHeight + rt$1 * 2), this._tmpCtx = F$1(this._tmpCanvas.getContext("2d", { alpha: this._config.allowTransparency, willReadFrequently: true }));
  }
  get pages() {
    return this._pages;
  }
  dispose() {
    this._tmpCanvas.remove();
    for (let e of this.pages) e.canvas.remove();
    this._onAddTextureAtlasCanvas.dispose();
  }
  warmUp() {
    this._didWarmUp || (this._doWarmUp(), this._didWarmUp = true);
  }
  _doWarmUp() {
    let e = new wn$1();
    for (let t = 33; t < 126; t++) e.enqueue(() => {
      if (!this._cacheMap.get(t, 0, 0, 0)) {
        let n = this._drawToCache(t, 0, 0, 0, false, void 0);
        this._cacheMap.set(t, 0, 0, 0, n);
      }
    });
  }
  beginFrame() {
    return this._requestClearModel;
  }
  clearTexture() {
    if (!(this._pages[0].currentRow.x === 0 && this._pages[0].currentRow.y === 0)) {
      for (let e of this._pages) e.clear();
      this._cacheMap.clear(), this._cacheMapCombined.clear(), this._didWarmUp = false;
    }
  }
  _createNewPage() {
    if (i6.maxAtlasPages && this._pages.length >= Math.max(4, i6.maxAtlasPages)) {
      let t = this._pages.filter((u) => u.canvas.width * 2 <= (i6.maxTextureSize || 4096)).sort((u, c) => c.canvas.width !== u.canvas.width ? c.canvas.width - u.canvas.width : c.percentageUsed - u.percentageUsed), n = -1, s15 = 0;
      for (let u = 0; u < t.length; u++) if (t[u].canvas.width !== s15) n = u, s15 = t[u].canvas.width;
      else if (u - n === 3) break;
      let o2 = t.slice(n, n + 4), r8 = o2.map((u) => u.glyphs[0].texturePage).sort((u, c) => u > c ? 1 : -1), a = this.pages.length - o2.length, l2 = this._mergePages(o2, a);
      l2.version++;
      for (let u = r8.length - 1; u >= 0; u--) this._deletePage(r8[u]);
      this.pages.push(l2), this._requestClearModel = true, this._onAddTextureAtlasCanvas.fire(l2.canvas);
    }
    let e = new ot$1(this._document, this._textureSize);
    return this._pages.push(e), this._activePages.push(e), this._onAddTextureAtlasCanvas.fire(e.canvas), e;
  }
  _mergePages(e, t) {
    let n = e[0].canvas.width * 2, s15 = new ot$1(this._document, n, e);
    for (let [o2, r8] of e.entries()) {
      let a = o2 * r8.canvas.width % n, l2 = Math.floor(o2 / 2) * r8.canvas.height;
      s15.ctx.drawImage(r8.canvas, a, l2);
      for (let c of r8.glyphs) c.texturePage = t, c.sizeClipSpace.x = c.size.x / n, c.sizeClipSpace.y = c.size.y / n, c.texturePosition.x += a, c.texturePosition.y += l2, c.texturePositionClipSpace.x = c.texturePosition.x / n, c.texturePositionClipSpace.y = c.texturePosition.y / n;
      this._onRemoveTextureAtlasCanvas.fire(r8.canvas);
      let u = this._activePages.indexOf(r8);
      u !== -1 && this._activePages.splice(u, 1);
    }
    return s15;
  }
  _deletePage(e) {
    this._pages.splice(e, 1);
    for (let t = e; t < this._pages.length; t++) {
      let n = this._pages[t];
      for (let s15 of n.glyphs) s15.texturePage--;
      n.version++;
    }
  }
  getRasterizedGlyphCombinedChar(e, t, n, s15, o2, r8) {
    return this._getFromCacheMap(this._cacheMapCombined, e, t, n, s15, o2, r8);
  }
  getRasterizedGlyph(e, t, n, s15, o2, r8) {
    return this._getFromCacheMap(this._cacheMap, e, t, n, s15, o2, r8);
  }
  _getFromCacheMap(e, t, n, s15, o2, r8, a) {
    return st$1 = e.get(t, n, s15, o2), st$1 || (st$1 = this._drawToCache(t, n, s15, o2, r8, a), e.set(t, n, s15, o2, st$1)), st$1;
  }
  _getColorFromAnsiIndex(e) {
    if (e >= this._config.colors.ansi.length) throw new Error("No color found for idx " + e);
    return this._config.colors.ansi[e];
  }
  _getBackgroundColor(e, t, n, s15) {
    if (this._config.allowTransparency) return Z;
    let o2;
    switch (e) {
      case 16777216:
      case 33554432:
        o2 = this._getColorFromAnsiIndex(t);
        break;
      case 50331648:
        let r8 = he$1.toColorRGB(t);
        o2 = X$1.toColor(r8[0], r8[1], r8[2]);
        break;
      case 0:
      default:
        n ? o2 = Ue$1.opaque(this._config.colors.foreground) : o2 = this._config.colors.background;
        break;
    }
    return this._config.allowTransparency || (o2 = Ue$1.opaque(o2)), o2;
  }
  _getForegroundColor(e, t, n, s15, o2, r8, a, l2, u, c) {
    let d = this._getMinimumContrastColor(e, t, n, s15, o2, r8, a, u, l2, c);
    if (d) return d;
    let h2;
    switch (o2) {
      case 16777216:
      case 33554432:
        this._config.drawBoldTextInBrightColors && u && r8 < 8 && (r8 += 8), h2 = this._getColorFromAnsiIndex(r8);
        break;
      case 50331648:
        let f = he$1.toColorRGB(r8);
        h2 = X$1.toColor(f[0], f[1], f[2]);
        break;
      case 0:
      default:
        a ? h2 = this._config.colors.background : h2 = this._config.colors.foreground;
    }
    return this._config.allowTransparency && (h2 = Ue$1.opaque(h2)), l2 && (h2 = Ue$1.multiplyOpacity(h2, gn$1)), h2;
  }
  _resolveBackgroundRgba(e, t, n) {
    switch (e) {
      case 16777216:
      case 33554432:
        return this._getColorFromAnsiIndex(t).rgba;
      case 50331648:
        return t << 8;
      case 0:
      default:
        return n ? this._config.colors.foreground.rgba : this._config.colors.background.rgba;
    }
  }
  _resolveForegroundRgba(e, t, n, s15) {
    switch (e) {
      case 16777216:
      case 33554432:
        return this._config.drawBoldTextInBrightColors && s15 && t < 8 && (t += 8), this._getColorFromAnsiIndex(t).rgba;
      case 50331648:
        return t << 8;
      case 0:
      default:
        return n ? this._config.colors.background.rgba : this._config.colors.foreground.rgba;
    }
  }
  _getMinimumContrastColor(e, t, n, s15, o2, r8, a, l2, u, c) {
    if (this._config.minimumContrastRatio === 1 || c) return;
    let d = this._getContrastCache(u), h2 = d.getColor(e, s15);
    if (h2 !== void 0) return h2 || void 0;
    let f = this._resolveBackgroundRgba(t, n, a), I2 = this._resolveForegroundRgba(o2, r8, a, l2), L3 = Te$1.ensureContrastRatio(f, I2, this._config.minimumContrastRatio / (u ? 2 : 1));
    if (!L3) {
      d.setColor(e, s15, null);
      return;
    }
    let M3 = X$1.toColor(L3 >> 24 & 255, L3 >> 16 & 255, L3 >> 8 & 255);
    return d.setColor(e, s15, M3), M3;
  }
  _getContrastCache(e) {
    return e ? this._config.colors.halfContrastCache : this._config.colors.contrastCache;
  }
  _drawToCache(e, t, n, s15, o2, r8) {
    let a = typeof e == "number" ? String.fromCharCode(e) : e;
    r8 && this._tmpCanvas.parentElement !== r8 && (this._tmpCanvas.style.display = "none", r8.append(this._tmpCanvas));
    let l2 = Math.min(this._config.deviceCellWidth * Math.max(a.length, 2) + rt$1 * 2, this._config.deviceMaxTextureSize);
    this._tmpCanvas.width < l2 && (this._tmpCanvas.width = l2);
    let u = Math.min(this._config.deviceCellHeight + rt$1 * 4, this._textureSize);
    if (this._tmpCanvas.height < u && (this._tmpCanvas.height = u), this._tmpCtx.save(), this._workAttributeData.fg = n, this._workAttributeData.bg = t, this._workAttributeData.extended.ext = s15, !!this._workAttributeData.isInvisible()) return An;
    let d = !!this._workAttributeData.isBold(), h2 = !!this._workAttributeData.isInverse(), f = !!this._workAttributeData.isDim(), I2 = !!this._workAttributeData.isItalic(), L3 = !!this._workAttributeData.isUnderline(), M3 = !!this._workAttributeData.isStrikethrough(), q2 = !!this._workAttributeData.isOverline(), S2 = this._workAttributeData.getFgColor(), W2 = this._workAttributeData.getFgColorMode(), E = this._workAttributeData.getBgColor(), y = this._workAttributeData.getBgColorMode();
    if (h2) {
      let x = S2;
      S2 = E, E = x;
      let R = W2;
      W2 = y, y = R;
    }
    let w2 = this._getBackgroundColor(y, E, h2, f);
    this._tmpCtx.globalCompositeOperation = "copy", this._tmpCtx.fillStyle = w2.css, this._tmpCtx.fillRect(0, 0, this._tmpCanvas.width, this._tmpCanvas.height), this._tmpCtx.globalCompositeOperation = "source-over";
    let G4 = d ? this._config.fontWeightBold : this._config.fontWeight, ue2 = I2 ? "italic" : "";
    this._tmpCtx.font = `${ue2} ${G4} ${this._config.fontSize * this._config.devicePixelRatio}px ${this._config.fontFamily}`, this._tmpCtx.textBaseline = St$1;
    let Se2 = a.length === 1 && Rt$1(a.charCodeAt(0)), ce2 = a.length === 1 && fn$1(a.charCodeAt(0)), we3 = this._getForegroundColor(t, y, E, n, W2, S2, h2, f, d, Dt$1(a.charCodeAt(0)));
    this._tmpCtx.fillStyle = we3.css;
    let A2 = ce2 ? 0 : rt$1 * 2, se3 = false;
    this._config.customGlyphs !== false && (se3 = yn$1(this._tmpCtx, a, A2, A2, this._config.deviceCellWidth, this._config.deviceCellHeight, this._config.fontSize, this._config.devicePixelRatio));
    let v3 = !Se2, p;
    if (typeof e == "number" ? p = this._unicodeService.wcwidth(e) : p = this._unicodeService.getStringCellWidth(e), L3) {
      this._tmpCtx.save();
      let x = Math.max(1, Math.floor(this._config.fontSize * this._config.devicePixelRatio / 15)), R = x % 2 === 1 ? 0.5 : 0;
      if (this._tmpCtx.lineWidth = x, this._workAttributeData.isUnderlineColorDefault()) this._tmpCtx.strokeStyle = this._tmpCtx.fillStyle;
      else if (this._workAttributeData.isUnderlineColorRGB()) v3 = false, this._tmpCtx.strokeStyle = `rgb(${he$1.toColorRGB(this._workAttributeData.getUnderlineColor()).join(",")})`;
      else {
        v3 = false;
        let ie3 = this._workAttributeData.getUnderlineColor();
        this._config.drawBoldTextInBrightColors && this._workAttributeData.isBold() && ie3 < 8 && (ie3 += 8), this._tmpCtx.strokeStyle = this._getColorFromAnsiIndex(ie3).css;
      }
      this._tmpCtx.beginPath();
      let $2 = A2, P3 = Math.ceil(A2 + this._config.deviceCharHeight) - R - (o2 ? x * 2 : 0), de3 = P3 + x, Re3 = P3 + x * 2, oe = this._workAttributeData.getUnderlineVariantOffset();
      for (let ie3 = 0; ie3 < p; ie3++) {
        this._tmpCtx.save();
        let N2 = $2 + ie3 * this._config.deviceCellWidth, ne2 = $2 + (ie3 + 1) * this._config.deviceCellWidth, di = N2 + this._config.deviceCellWidth / 2;
        switch (this._workAttributeData.extended.underlineStyle) {
          case 2:
            this._tmpCtx.moveTo(N2, P3), this._tmpCtx.lineTo(ne2, P3), this._tmpCtx.moveTo(N2, Re3), this._tmpCtx.lineTo(ne2, Re3);
            break;
          case 3:
            let ft2 = x <= 1 ? Re3 : Math.ceil(A2 + this._config.deviceCharHeight - x / 2) - R, mt2 = x <= 1 ? P3 : Math.ceil(A2 + this._config.deviceCharHeight + x / 2) - R, qi2 = new Path2D();
            qi2.rect(N2, P3, this._config.deviceCellWidth, Re3 - P3), this._tmpCtx.clip(qi2), this._tmpCtx.moveTo(N2 - this._config.deviceCellWidth / 2, de3), this._tmpCtx.bezierCurveTo(N2 - this._config.deviceCellWidth / 2, mt2, N2, mt2, N2, de3), this._tmpCtx.bezierCurveTo(N2, ft2, di, ft2, di, de3), this._tmpCtx.bezierCurveTo(di, mt2, ne2, mt2, ne2, de3), this._tmpCtx.bezierCurveTo(ne2, ft2, ne2 + this._config.deviceCellWidth / 2, ft2, ne2 + this._config.deviceCellWidth / 2, de3);
            break;
          case 4:
            let _t2 = oe === 0 ? 0 : oe >= x ? x * 2 - oe : x - oe;
            !(oe >= x) === false || _t2 === 0 ? (this._tmpCtx.setLineDash([Math.round(x), Math.round(x)]), this._tmpCtx.moveTo(N2 + _t2, P3), this._tmpCtx.lineTo(ne2, P3)) : (this._tmpCtx.setLineDash([Math.round(x), Math.round(x)]), this._tmpCtx.moveTo(N2, P3), this._tmpCtx.lineTo(N2 + _t2, P3), this._tmpCtx.moveTo(N2 + _t2 + x, P3), this._tmpCtx.lineTo(ne2, P3)), oe = bn$1(ne2 - N2, x, oe);
            break;
          case 5:
            let Er = 0.6, yr2 = 0.3, hi2 = ne2 - N2, ji2 = Math.floor(Er * hi2), Xi2 = Math.floor(yr2 * hi2), Ir2 = hi2 - ji2 - Xi2;
            this._tmpCtx.setLineDash([ji2, Xi2, Ir2]), this._tmpCtx.moveTo(N2, P3), this._tmpCtx.lineTo(ne2, P3);
            break;
          case 1:
          default:
            this._tmpCtx.moveTo(N2, P3), this._tmpCtx.lineTo(ne2, P3);
            break;
        }
        this._tmpCtx.stroke(), this._tmpCtx.restore();
      }
      if (this._tmpCtx.restore(), !se3 && this._config.fontSize >= 12 && !this._config.allowTransparency && a !== " ") {
        this._tmpCtx.save(), this._tmpCtx.textBaseline = "alphabetic";
        let ie3 = this._tmpCtx.measureText(a);
        if (this._tmpCtx.restore(), "actualBoundingBoxDescent" in ie3 && ie3.actualBoundingBoxDescent > 0) {
          this._tmpCtx.save();
          let N2 = new Path2D();
          N2.rect($2, P3 - Math.ceil(x / 2), this._config.deviceCellWidth * p, Re3 - P3 + Math.ceil(x / 2)), this._tmpCtx.clip(N2), this._tmpCtx.lineWidth = this._config.devicePixelRatio * 3, this._tmpCtx.strokeStyle = w2.css, this._tmpCtx.strokeText(a, A2, A2 + this._config.deviceCharHeight), this._tmpCtx.restore();
        }
      }
    }
    if (q2) {
      let x = Math.max(1, Math.floor(this._config.fontSize * this._config.devicePixelRatio / 15)), R = x % 2 === 1 ? 0.5 : 0;
      this._tmpCtx.lineWidth = x, this._tmpCtx.strokeStyle = this._tmpCtx.fillStyle, this._tmpCtx.beginPath(), this._tmpCtx.moveTo(A2, A2 + R), this._tmpCtx.lineTo(A2 + this._config.deviceCharWidth * p, A2 + R), this._tmpCtx.stroke();
    }
    if (se3 || this._tmpCtx.fillText(a, A2, A2 + this._config.deviceCharHeight), a === "_" && !this._config.allowTransparency) {
      let x = Di$1(this._tmpCtx.getImageData(A2, A2, this._config.deviceCellWidth, this._config.deviceCellHeight), w2, we3, v3);
      if (x) for (let R = 1; R <= 5 && (this._tmpCtx.save(), this._tmpCtx.fillStyle = w2.css, this._tmpCtx.fillRect(0, 0, this._tmpCanvas.width, this._tmpCanvas.height), this._tmpCtx.restore(), this._tmpCtx.fillText(a, A2, A2 + this._config.deviceCharHeight - R), x = Di$1(this._tmpCtx.getImageData(A2, A2, this._config.deviceCellWidth, this._config.deviceCellHeight), w2, we3, v3), !!x); R++) ;
    }
    if (M3) {
      let x = Math.max(1, Math.floor(this._config.fontSize * this._config.devicePixelRatio / 10)), R = this._tmpCtx.lineWidth % 2 === 1 ? 0.5 : 0;
      this._tmpCtx.lineWidth = x, this._tmpCtx.strokeStyle = this._tmpCtx.fillStyle, this._tmpCtx.beginPath(), this._tmpCtx.moveTo(A2, A2 + Math.floor(this._config.deviceCharHeight / 2) - R), this._tmpCtx.lineTo(A2 + this._config.deviceCharWidth * p, A2 + Math.floor(this._config.deviceCharHeight / 2) - R), this._tmpCtx.stroke();
    }
    this._tmpCtx.restore();
    let g2 = this._tmpCtx.getImageData(0, 0, this._tmpCanvas.width, this._tmpCanvas.height), b2;
    if (this._config.allowTransparency ? b2 = Jr$1(g2) : b2 = Di$1(g2, w2, we3, v3), b2) return An;
    let m2 = this._findGlyphBoundingBox(g2, this._workBoundingBox, l2, ce2, se3, A2), _3, T;
    for (; ; ) {
      if (this._activePages.length === 0) {
        let x = this._createNewPage();
        _3 = x, T = x.currentRow, T.height = m2.size.y;
        break;
      }
      _3 = this._activePages[this._activePages.length - 1], T = _3.currentRow;
      for (let x of this._activePages) m2.size.y <= x.currentRow.height && (_3 = x, T = x.currentRow);
      for (let x = this._activePages.length - 1; x >= 0; x--) for (let R of this._activePages[x].fixedRows) R.height <= T.height && m2.size.y <= R.height && (_3 = this._activePages[x], T = R);
      if (m2.size.x > this._textureSize) {
        this._overflowSizePage || (this._overflowSizePage = new ot$1(this._document, this._config.deviceMaxTextureSize), this.pages.push(this._overflowSizePage), this._requestClearModel = true, this._onAddTextureAtlasCanvas.fire(this._overflowSizePage.canvas)), _3 = this._overflowSizePage, T = this._overflowSizePage.currentRow, T.x + m2.size.x >= _3.canvas.width && (T.x = 0, T.y += T.height, T.height = 0);
        break;
      }
      if (T.y + m2.size.y >= _3.canvas.height || T.height > m2.size.y + 2) {
        let x = false;
        if (_3.currentRow.y + _3.currentRow.height + m2.size.y >= _3.canvas.height) {
          let R;
          for (let $2 of this._activePages) if ($2.currentRow.y + $2.currentRow.height + m2.size.y < $2.canvas.height) {
            R = $2;
            break;
          }
          if (R) _3 = R;
          else if (i6.maxAtlasPages && this._pages.length >= i6.maxAtlasPages && T.y + m2.size.y <= _3.canvas.height && T.height >= m2.size.y && T.x + m2.size.x <= _3.canvas.width) x = true;
          else {
            let $2 = this._createNewPage();
            _3 = $2, T = $2.currentRow, T.height = m2.size.y, x = true;
          }
        }
        x || (_3.currentRow.height > 0 && _3.fixedRows.push(_3.currentRow), T = { x: 0, y: _3.currentRow.y + _3.currentRow.height, height: m2.size.y }, _3.fixedRows.push(T), _3.currentRow = { x: 0, y: T.y + T.height, height: 0 });
      }
      if (T.x + m2.size.x <= _3.canvas.width) break;
      T === _3.currentRow ? (T.x = 0, T.y += T.height, T.height = 0) : _3.fixedRows.splice(_3.fixedRows.indexOf(T), 1);
    }
    return m2.texturePage = this._pages.indexOf(_3), m2.texturePosition.x = T.x, m2.texturePosition.y = T.y, m2.texturePositionClipSpace.x = T.x / _3.canvas.width, m2.texturePositionClipSpace.y = T.y / _3.canvas.height, m2.sizeClipSpace.x /= _3.canvas.width, m2.sizeClipSpace.y /= _3.canvas.height, T.height = Math.max(T.height, m2.size.y), T.x += m2.size.x, _3.ctx.putImageData(g2, m2.texturePosition.x - this._workBoundingBox.left, m2.texturePosition.y - this._workBoundingBox.top, this._workBoundingBox.left, this._workBoundingBox.top, m2.size.x, m2.size.y), _3.addGlyph(m2), _3.version++, m2;
  }
  _findGlyphBoundingBox(e, t, n, s15, o2, r8) {
    t.top = 0;
    let a = s15 ? this._config.deviceCellHeight : this._tmpCanvas.height, l2 = s15 ? this._config.deviceCellWidth : n, u = false;
    for (let c = 0; c < a; c++) {
      for (let d = 0; d < l2; d++) {
        let h2 = c * this._tmpCanvas.width * 4 + d * 4 + 3;
        if (e.data[h2] !== 0) {
          t.top = c, u = true;
          break;
        }
      }
      if (u) break;
    }
    t.left = 0, u = false;
    for (let c = 0; c < r8 + l2; c++) {
      for (let d = 0; d < a; d++) {
        let h2 = d * this._tmpCanvas.width * 4 + c * 4 + 3;
        if (e.data[h2] !== 0) {
          t.left = c, u = true;
          break;
        }
      }
      if (u) break;
    }
    t.right = l2, u = false;
    for (let c = r8 + l2 - 1; c >= r8; c--) {
      for (let d = 0; d < a; d++) {
        let h2 = d * this._tmpCanvas.width * 4 + c * 4 + 3;
        if (e.data[h2] !== 0) {
          t.right = c, u = true;
          break;
        }
      }
      if (u) break;
    }
    t.bottom = a, u = false;
    for (let c = a - 1; c >= 0; c--) {
      for (let d = 0; d < l2; d++) {
        let h2 = c * this._tmpCanvas.width * 4 + d * 4 + 3;
        if (e.data[h2] !== 0) {
          t.bottom = c, u = true;
          break;
        }
      }
      if (u) break;
    }
    return { texturePage: 0, texturePosition: { x: 0, y: 0 }, texturePositionClipSpace: { x: 0, y: 0 }, size: { x: t.right - t.left + 1, y: t.bottom - t.top + 1 }, sizeClipSpace: { x: t.right - t.left + 1, y: t.bottom - t.top + 1 }, offset: { x: -t.left + r8 + (s15 || o2 ? Math.floor((this._config.deviceCellWidth - this._config.deviceCharWidth) / 2) : 0), y: -t.top + r8 + (s15 || o2 ? this._config.lineHeight === 1 ? 0 : Math.round((this._config.deviceCellHeight - this._config.deviceCharHeight) / 2) : 0) } };
  }
}, ot$1 = class ot {
  constructor(e, t, n) {
    this._usedPixels = 0;
    this._glyphs = [];
    this.version = 0;
    this.currentRow = { x: 0, y: 0, height: 0 };
    this.fixedRows = [];
    if (n) for (let s15 of n) this._glyphs.push(...s15.glyphs), this._usedPixels += s15._usedPixels;
    this.canvas = Sn$1(e, t, t), this.ctx = F$1(this.canvas.getContext("2d", { alpha: true }));
  }
  get percentageUsed() {
    return this._usedPixels / (this.canvas.width * this.canvas.height);
  }
  get glyphs() {
    return this._glyphs;
  }
  addGlyph(e) {
    this._glyphs.push(e), this._usedPixels += e.size.x * e.size.y;
  }
  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height), this.currentRow.x = 0, this.currentRow.y = 0, this.currentRow.height = 0, this.fixedRows.length = 0, this.version++;
  }
};
function Di$1(i8, e, t, n) {
  let s15 = e.rgba >>> 24, o2 = e.rgba >>> 16 & 255, r8 = e.rgba >>> 8 & 255, a = t.rgba >>> 24, l2 = t.rgba >>> 16 & 255, u = t.rgba >>> 8 & 255, c = Math.floor((Math.abs(s15 - a) + Math.abs(o2 - l2) + Math.abs(r8 - u)) / 12), d = true;
  for (let h2 = 0; h2 < i8.data.length; h2 += 4) i8.data[h2] === s15 && i8.data[h2 + 1] === o2 && i8.data[h2 + 2] === r8 || n && Math.abs(i8.data[h2] - s15) + Math.abs(i8.data[h2 + 1] - o2) + Math.abs(i8.data[h2 + 2] - r8) < c ? i8.data[h2 + 3] = 0 : d = false;
  return d;
}
function Jr$1(i8) {
  for (let e = 0; e < i8.data.length; e += 4) if (i8.data[e + 3] > 0) return false;
  return true;
}
function Sn$1(i8, e, t) {
  let n = i8.createElement("canvas");
  return n.width = e, n.height = t, n;
}
function On(i8, e, t, n, s15, o2, r8, a) {
  let l2 = { foreground: o2.foreground, background: o2.background, cursor: Z, cursorAccent: Z, selectionForeground: Z, selectionBackgroundTransparent: Z, selectionBackgroundOpaque: Z, selectionInactiveBackgroundTransparent: Z, selectionInactiveBackgroundOpaque: Z, overviewRulerBorder: Z, scrollbarSliderBackground: Z, scrollbarSliderHoverBackground: Z, scrollbarSliderActiveBackground: Z, ansi: o2.ansi.slice(), contrastCache: o2.contrastCache, halfContrastCache: o2.halfContrastCache };
  return { customGlyphs: s15.customGlyphs, devicePixelRatio: r8, deviceMaxTextureSize: a, letterSpacing: s15.letterSpacing, lineHeight: s15.lineHeight, deviceCellWidth: i8, deviceCellHeight: e, deviceCharWidth: t, deviceCharHeight: n, fontFamily: s15.fontFamily, fontSize: s15.fontSize, fontWeight: s15.fontWeight, fontWeightBold: s15.fontWeightBold, allowTransparency: s15.allowTransparency, drawBoldTextInBrightColors: s15.drawBoldTextInBrightColors, minimumContrastRatio: s15.minimumContrastRatio, colors: l2 };
}
function Mi$1(i8, e) {
  for (let t = 0; t < i8.colors.ansi.length; t++) if (i8.colors.ansi[t].rgba !== e.colors.ansi[t].rgba) return false;
  return i8.devicePixelRatio === e.devicePixelRatio && i8.customGlyphs === e.customGlyphs && i8.lineHeight === e.lineHeight && i8.letterSpacing === e.letterSpacing && i8.fontFamily === e.fontFamily && i8.fontSize === e.fontSize && i8.fontWeight === e.fontWeight && i8.fontWeightBold === e.fontWeightBold && i8.allowTransparency === e.allowTransparency && i8.deviceCharWidth === e.deviceCharWidth && i8.deviceCharHeight === e.deviceCharHeight && i8.drawBoldTextInBrightColors === e.drawBoldTextInBrightColors && i8.minimumContrastRatio === e.minimumContrastRatio && i8.colors.foreground.rgba === e.colors.foreground.rgba && i8.colors.background.rgba === e.colors.background.rgba;
}
function Fn$1(i8) {
  return (i8 & 50331648) === 16777216 || (i8 & 50331648) === 33554432;
}
var le = [];
function Nt$1(i8, e, t, n, s15, o2, r8, a, l2) {
  let u = On(n, s15, o2, r8, e, t, a, l2);
  for (let h2 = 0; h2 < le.length; h2++) {
    let f = le[h2], I2 = f.ownedBy.indexOf(i8);
    if (I2 >= 0) {
      if (Mi$1(f.config, u)) return f.atlas;
      f.ownedBy.length === 1 ? (f.atlas.dispose(), le.splice(h2, 1)) : f.ownedBy.splice(I2, 1);
      break;
    }
  }
  for (let h2 = 0; h2 < le.length; h2++) {
    let f = le[h2];
    if (Mi$1(f.config, u)) return f.ownedBy.push(i8), f.atlas;
  }
  let c = i8._core, d = { atlas: new ae$1(document, u, c.unicodeService), config: u, ownedBy: [i8] };
  return le.push(d), d.atlas;
}
function Ai$1(i8) {
  for (let e = 0; e < le.length; e++) {
    let t = le[e].ownedBy.indexOf(i8);
    if (t !== -1) {
      le[e].ownedBy.length === 1 ? (le[e].atlas.dispose(), le.splice(e, 1)) : le[e].ownedBy.splice(t, 1);
      break;
    }
  }
}
var Ut$1 = 600, Ht = class {
  constructor(e, t) {
    this._renderCallback = e;
    this._coreBrowserService = t;
    this.isCursorVisible = true, this._coreBrowserService.isFocused && this._restartInterval();
  }
  get isPaused() {
    return !(this._blinkStartTimeout || this._blinkInterval);
  }
  dispose() {
    this._blinkInterval && (this._coreBrowserService.window.clearInterval(this._blinkInterval), this._blinkInterval = void 0), this._blinkStartTimeout && (this._coreBrowserService.window.clearTimeout(this._blinkStartTimeout), this._blinkStartTimeout = void 0), this._animationFrame && (this._coreBrowserService.window.cancelAnimationFrame(this._animationFrame), this._animationFrame = void 0);
  }
  restartBlinkAnimation() {
    this.isPaused || (this._animationTimeRestarted = Date.now(), this.isCursorVisible = true, this._animationFrame || (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => {
      this._renderCallback(), this._animationFrame = void 0;
    })));
  }
  _restartInterval(e = Ut$1) {
    this._blinkInterval && (this._coreBrowserService.window.clearInterval(this._blinkInterval), this._blinkInterval = void 0), this._blinkStartTimeout = this._coreBrowserService.window.setTimeout(() => {
      if (this._animationTimeRestarted) {
        let t = Ut$1 - (Date.now() - this._animationTimeRestarted);
        if (this._animationTimeRestarted = void 0, t > 0) {
          this._restartInterval(t);
          return;
        }
      }
      this.isCursorVisible = false, this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => {
        this._renderCallback(), this._animationFrame = void 0;
      }), this._blinkInterval = this._coreBrowserService.window.setInterval(() => {
        if (this._animationTimeRestarted) {
          let t = Ut$1 - (Date.now() - this._animationTimeRestarted);
          this._animationTimeRestarted = void 0, this._restartInterval(t);
          return;
        }
        this.isCursorVisible = !this.isCursorVisible, this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => {
          this._renderCallback(), this._animationFrame = void 0;
        });
      }, Ut$1);
    }, e);
  }
  pause() {
    this.isCursorVisible = true, this._blinkInterval && (this._coreBrowserService.window.clearInterval(this._blinkInterval), this._blinkInterval = void 0), this._blinkStartTimeout && (this._coreBrowserService.window.clearTimeout(this._blinkStartTimeout), this._blinkStartTimeout = void 0), this._animationFrame && (this._coreBrowserService.window.cancelAnimationFrame(this._animationFrame), this._animationFrame = void 0);
  }
  resume() {
    this.pause(), this._animationTimeRestarted = void 0, this._restartInterval(), this.restartBlinkAnimation();
  }
};
function Si$1(i8, e, t) {
  let n = new e.ResizeObserver((s15) => {
    let o2 = s15.find((l2) => l2.target === i8);
    if (!o2) return;
    if (!("devicePixelContentBoxSize" in o2)) {
      n == null ? void 0 : n.disconnect(), n = void 0;
      return;
    }
    let r8 = o2.devicePixelContentBoxSize[0].inlineSize, a = o2.devicePixelContentBoxSize[0].blockSize;
    r8 > 0 && a > 0 && t(r8, a);
  });
  try {
    n.observe(i8, { box: ["device-pixel-content-box"] });
  } catch {
    n.disconnect(), n = void 0;
  }
  return O(() => n == null ? void 0 : n.disconnect());
}
function kn(i8) {
  return i8 > 65535 ? (i8 -= 65536, String.fromCharCode((i8 >> 10) + 55296) + String.fromCharCode(i8 % 1024 + 56320)) : String.fromCharCode(i8);
}
var at$1 = class i7 extends he$1 {
  constructor() {
    super(...arguments);
    this.content = 0;
    this.fg = 0;
    this.bg = 0;
    this.extended = new it();
    this.combinedData = "";
  }
  static fromCharData(t) {
    let n = new i7();
    return n.setFromCharData(t), n;
  }
  isCombined() {
    return this.content & 2097152;
  }
  getWidth() {
    return this.content >> 22;
  }
  getChars() {
    return this.content & 2097152 ? this.combinedData : this.content & 2097151 ? kn(this.content & 2097151) : "";
  }
  getCode() {
    return this.isCombined() ? this.combinedData.charCodeAt(this.combinedData.length - 1) : this.content & 2097151;
  }
  setFromCharData(t) {
    this.fg = t[0], this.bg = 0;
    let n = false;
    if (t[1].length > 2) n = true;
    else if (t[1].length === 2) {
      let s15 = t[1].charCodeAt(0);
      if (55296 <= s15 && s15 <= 56319) {
        let o2 = t[1].charCodeAt(1);
        56320 <= o2 && o2 <= 57343 ? this.content = (s15 - 55296) * 1024 + o2 - 56320 + 65536 | t[2] << 22 : n = true;
      } else n = true;
    } else this.content = t[1].charCodeAt(0) | t[2] << 22;
    n && (this.combinedData = t[1], this.content = 2097152 | t[2] << 22);
  }
  getAsCharData() {
    return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
  }
};
var Gt$1 = new Float32Array([2, 0, 0, 0, 0, -2, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1]);
function $t$1(i8, e, t) {
  let n = F$1(i8.createProgram());
  if (i8.attachShader(n, F$1(Pn$1(i8, i8.VERTEX_SHADER, e))), i8.attachShader(n, F$1(Pn$1(i8, i8.FRAGMENT_SHADER, t))), i8.linkProgram(n), i8.getProgramParameter(n, i8.LINK_STATUS)) return n;
  console.error(i8.getProgramInfoLog(n)), i8.deleteProgram(n);
}
function Pn$1(i8, e, t) {
  let n = F$1(i8.createShader(e));
  if (i8.shaderSource(n, t), i8.compileShader(n), i8.getShaderParameter(n, i8.COMPILE_STATUS)) return n;
  console.error(i8.getShaderInfoLog(n)), i8.deleteShader(n);
}
function Bn(i8, e) {
  let t = Math.min(i8.length * 2, e), n = new Float32Array(t);
  for (let s15 = 0; s15 < i8.length; s15++) n[s15] = i8[s15];
  return n;
}
var Wt$1 = class Wt {
  constructor(e) {
    this.texture = e, this.version = -1;
  }
};
var is = `#version 300 es
layout (location = 0) in vec2 a_unitquad;
layout (location = 1) in vec2 a_cellpos;
layout (location = 2) in vec2 a_offset;
layout (location = 3) in vec2 a_size;
layout (location = 4) in float a_texpage;
layout (location = 5) in vec2 a_texcoord;
layout (location = 6) in vec2 a_texsize;

uniform mat4 u_projection;
uniform vec2 u_resolution;

out vec2 v_texcoord;
flat out int v_texpage;

void main() {
  vec2 zeroToOne = (a_offset / u_resolution) + a_cellpos + (a_unitquad * a_size);
  gl_Position = u_projection * vec4(zeroToOne, 0.0, 1.0);
  v_texpage = int(a_texpage);
  v_texcoord = a_texcoord + a_unitquad * a_texsize;
}`;
function ns(i8) {
  let e = "";
  for (let t = 1; t < i8; t++) e += ` else if (v_texpage == ${t}) { outColor = texture(u_texture[${t}], v_texcoord); }`;
  return `#version 300 es
precision lowp float;

in vec2 v_texcoord;
flat in int v_texpage;

uniform sampler2D u_texture[${i8}];

out vec4 outColor;

void main() {
  if (v_texpage == 0) {
    outColor = texture(u_texture[0], v_texcoord);
  } ${e}
}`;
}
var De$1 = 11, Ve$1 = De$1 * Float32Array.BYTES_PER_ELEMENT, rs = 2, H$1 = 0, k2, Fi$1 = 0, lt$1 = 0, Kt$1 = class Kt extends B$1 {
  constructor(t, n, s15, o2) {
    super();
    this._terminal = t;
    this._gl = n;
    this._dimensions = s15;
    this._optionsService = o2;
    this._activeBuffer = 0;
    this._vertices = { count: 0, attributes: new Float32Array(0), attributesBuffers: [new Float32Array(0), new Float32Array(0)] };
    let r8 = this._gl;
    ae$1.maxAtlasPages === void 0 && (ae$1.maxAtlasPages = Math.min(32, F$1(r8.getParameter(r8.MAX_TEXTURE_IMAGE_UNITS))), ae$1.maxTextureSize = F$1(r8.getParameter(r8.MAX_TEXTURE_SIZE))), this._program = F$1($t$1(r8, is, ns(ae$1.maxAtlasPages))), this._register(O(() => r8.deleteProgram(this._program))), this._projectionLocation = F$1(r8.getUniformLocation(this._program, "u_projection")), this._resolutionLocation = F$1(r8.getUniformLocation(this._program, "u_resolution")), this._textureLocation = F$1(r8.getUniformLocation(this._program, "u_texture")), this._vertexArrayObject = r8.createVertexArray(), r8.bindVertexArray(this._vertexArrayObject);
    let a = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), l2 = r8.createBuffer();
    this._register(O(() => r8.deleteBuffer(l2))), r8.bindBuffer(r8.ARRAY_BUFFER, l2), r8.bufferData(r8.ARRAY_BUFFER, a, r8.STATIC_DRAW), r8.enableVertexAttribArray(0), r8.vertexAttribPointer(0, 2, this._gl.FLOAT, false, 0, 0);
    let u = new Uint8Array([0, 1, 2, 3]), c = r8.createBuffer();
    this._register(O(() => r8.deleteBuffer(c))), r8.bindBuffer(r8.ELEMENT_ARRAY_BUFFER, c), r8.bufferData(r8.ELEMENT_ARRAY_BUFFER, u, r8.STATIC_DRAW), this._attributesBuffer = F$1(r8.createBuffer()), this._register(O(() => r8.deleteBuffer(this._attributesBuffer))), r8.bindBuffer(r8.ARRAY_BUFFER, this._attributesBuffer), r8.enableVertexAttribArray(2), r8.vertexAttribPointer(2, 2, r8.FLOAT, false, Ve$1, 0), r8.vertexAttribDivisor(2, 1), r8.enableVertexAttribArray(3), r8.vertexAttribPointer(3, 2, r8.FLOAT, false, Ve$1, 2 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(3, 1), r8.enableVertexAttribArray(4), r8.vertexAttribPointer(4, 1, r8.FLOAT, false, Ve$1, 4 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(4, 1), r8.enableVertexAttribArray(5), r8.vertexAttribPointer(5, 2, r8.FLOAT, false, Ve$1, 5 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(5, 1), r8.enableVertexAttribArray(6), r8.vertexAttribPointer(6, 2, r8.FLOAT, false, Ve$1, 7 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(6, 1), r8.enableVertexAttribArray(1), r8.vertexAttribPointer(1, 2, r8.FLOAT, false, Ve$1, 9 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(1, 1), r8.useProgram(this._program);
    let d = new Int32Array(ae$1.maxAtlasPages);
    for (let h2 = 0; h2 < ae$1.maxAtlasPages; h2++) d[h2] = h2;
    r8.uniform1iv(this._textureLocation, d), r8.uniformMatrix4fv(this._projectionLocation, false, Gt$1), this._atlasTextures = [];
    for (let h2 = 0; h2 < ae$1.maxAtlasPages; h2++) {
      let f = new Wt$1(F$1(r8.createTexture()));
      this._register(O(() => r8.deleteTexture(f.texture))), r8.activeTexture(r8.TEXTURE0 + h2), r8.bindTexture(r8.TEXTURE_2D, f.texture), r8.texParameteri(r8.TEXTURE_2D, r8.TEXTURE_WRAP_S, r8.CLAMP_TO_EDGE), r8.texParameteri(r8.TEXTURE_2D, r8.TEXTURE_WRAP_T, r8.CLAMP_TO_EDGE), r8.texImage2D(r8.TEXTURE_2D, 0, r8.RGBA, 1, 1, 0, r8.RGBA, r8.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255])), this._atlasTextures[h2] = f;
    }
    r8.enable(r8.BLEND), r8.blendFunc(r8.SRC_ALPHA, r8.ONE_MINUS_SRC_ALPHA), this.handleResize();
  }
  beginFrame() {
    return this._atlas ? this._atlas.beginFrame() : true;
  }
  updateCell(t, n, s15, o2, r8, a, l2, u, c) {
    this._updateCell(this._vertices.attributes, t, n, s15, o2, r8, a, l2, u, c);
  }
  _updateCell(t, n, s15, o2, r8, a, l2, u, c, d) {
    if (H$1 = (s15 * this._terminal.cols + n) * De$1, o2 === 0 || o2 === void 0) {
      t.fill(0, H$1, H$1 + De$1 - 1 - rs);
      return;
    }
    this._atlas && (u && u.length > 1 ? k2 = this._atlas.getRasterizedGlyphCombinedChar(u, r8, a, l2, false, this._terminal.element) : k2 = this._atlas.getRasterizedGlyph(o2, r8, a, l2, false, this._terminal.element), Fi$1 = Math.floor((this._dimensions.device.cell.width - this._dimensions.device.char.width) / 2), r8 !== d && k2.offset.x > Fi$1 ? (lt$1 = k2.offset.x - Fi$1, t[H$1] = -(k2.offset.x - lt$1) + this._dimensions.device.char.left, t[H$1 + 1] = -k2.offset.y + this._dimensions.device.char.top, t[H$1 + 2] = (k2.size.x - lt$1) / this._dimensions.device.canvas.width, t[H$1 + 3] = k2.size.y / this._dimensions.device.canvas.height, t[H$1 + 4] = k2.texturePage, t[H$1 + 5] = k2.texturePositionClipSpace.x + lt$1 / this._atlas.pages[k2.texturePage].canvas.width, t[H$1 + 6] = k2.texturePositionClipSpace.y, t[H$1 + 7] = k2.sizeClipSpace.x - lt$1 / this._atlas.pages[k2.texturePage].canvas.width, t[H$1 + 8] = k2.sizeClipSpace.y) : (t[H$1] = -k2.offset.x + this._dimensions.device.char.left, t[H$1 + 1] = -k2.offset.y + this._dimensions.device.char.top, t[H$1 + 2] = k2.size.x / this._dimensions.device.canvas.width, t[H$1 + 3] = k2.size.y / this._dimensions.device.canvas.height, t[H$1 + 4] = k2.texturePage, t[H$1 + 5] = k2.texturePositionClipSpace.x, t[H$1 + 6] = k2.texturePositionClipSpace.y, t[H$1 + 7] = k2.sizeClipSpace.x, t[H$1 + 8] = k2.sizeClipSpace.y), this._optionsService.rawOptions.rescaleOverlappingGlyphs && mn$1(o2, c, k2.size.x, this._dimensions.device.cell.width) && (t[H$1 + 2] = (this._dimensions.device.cell.width - 1) / this._dimensions.device.canvas.width));
  }
  clear() {
    let t = this._terminal, n = t.cols * t.rows * De$1;
    this._vertices.count !== n ? this._vertices.attributes = new Float32Array(n) : this._vertices.attributes.fill(0);
    let s15 = 0;
    for (; s15 < this._vertices.attributesBuffers.length; s15++) this._vertices.count !== n ? this._vertices.attributesBuffers[s15] = new Float32Array(n) : this._vertices.attributesBuffers[s15].fill(0);
    this._vertices.count = n, s15 = 0;
    for (let o2 = 0; o2 < t.rows; o2++) for (let r8 = 0; r8 < t.cols; r8++) this._vertices.attributes[s15 + 9] = r8 / t.cols, this._vertices.attributes[s15 + 10] = o2 / t.rows, s15 += De$1;
  }
  handleResize() {
    let t = this._gl;
    t.useProgram(this._program), t.viewport(0, 0, t.canvas.width, t.canvas.height), t.uniform2f(this._resolutionLocation, t.canvas.width, t.canvas.height), this.clear();
  }
  render(t) {
    if (!this._atlas) return;
    let n = this._gl;
    n.useProgram(this._program), n.bindVertexArray(this._vertexArrayObject), this._activeBuffer = (this._activeBuffer + 1) % 2;
    let s15 = this._vertices.attributesBuffers[this._activeBuffer], o2 = 0;
    for (let r8 = 0; r8 < t.lineLengths.length; r8++) {
      let a = r8 * this._terminal.cols * De$1, l2 = this._vertices.attributes.subarray(a, a + t.lineLengths[r8] * De$1);
      s15.set(l2, o2), o2 += l2.length;
    }
    n.bindBuffer(n.ARRAY_BUFFER, this._attributesBuffer), n.bufferData(n.ARRAY_BUFFER, s15.subarray(0, o2), n.STREAM_DRAW);
    for (let r8 = 0; r8 < this._atlas.pages.length; r8++) this._atlas.pages[r8].version !== this._atlasTextures[r8].version && this._bindAtlasPageTexture(n, this._atlas, r8);
    n.drawElementsInstanced(n.TRIANGLE_STRIP, 4, n.UNSIGNED_BYTE, 0, o2 / De$1);
  }
  setAtlas(t) {
    this._atlas = t;
    for (let n of this._atlasTextures) n.version = -1;
  }
  _bindAtlasPageTexture(t, n, s15) {
    t.activeTexture(t.TEXTURE0 + s15), t.bindTexture(t.TEXTURE_2D, this._atlasTextures[s15].texture), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE), t.texImage2D(t.TEXTURE_2D, 0, t.RGBA, t.RGBA, t.UNSIGNED_BYTE, n.pages[s15].canvas), t.generateMipmap(t.TEXTURE_2D), this._atlasTextures[s15].version = n.pages[s15].version;
  }
  setDimensions(t) {
    this._dimensions = t;
  }
};
var ki$1 = class ki {
  constructor() {
    this.clear();
  }
  clear() {
    this.hasSelection = false, this.columnSelectMode = false, this.viewportStartRow = 0, this.viewportEndRow = 0, this.viewportCappedStartRow = 0, this.viewportCappedEndRow = 0, this.startCol = 0, this.endCol = 0, this.selectionStart = void 0, this.selectionEnd = void 0;
  }
  update(e, t, n, s15 = false) {
    if (this.selectionStart = t, this.selectionEnd = n, !t || !n || t[0] === n[0] && t[1] === n[1]) {
      this.clear();
      return;
    }
    let o2 = e.buffers.active.ydisp, r8 = t[1] - o2, a = n[1] - o2, l2 = Math.max(r8, 0), u = Math.min(a, e.rows - 1);
    if (l2 >= e.rows || u < 0) {
      this.clear();
      return;
    }
    this.hasSelection = true, this.columnSelectMode = s15, this.viewportStartRow = r8, this.viewportEndRow = a, this.viewportCappedStartRow = l2, this.viewportCappedEndRow = u, this.startCol = t[0], this.endCol = n[0];
  }
  isCellSelected(e, t, n) {
    return this.hasSelection ? (n -= e.buffer.active.viewportY, this.columnSelectMode ? this.startCol <= this.endCol ? t >= this.startCol && n >= this.viewportCappedStartRow && t < this.endCol && n <= this.viewportCappedEndRow : t < this.startCol && n >= this.viewportCappedStartRow && t >= this.endCol && n <= this.viewportCappedEndRow : n > this.viewportStartRow && n < this.viewportEndRow || this.viewportStartRow === this.viewportEndRow && n === this.viewportStartRow && t >= this.startCol && t < this.endCol || this.viewportStartRow < this.viewportEndRow && n === this.viewportEndRow && t < this.endCol || this.viewportStartRow < this.viewportEndRow && n === this.viewportStartRow && t >= this.startCol) : false;
  }
};
function Nn() {
  return new ki$1();
}
var Ce$1 = 4, ze = 1, qe$1 = 2, Ct$1 = 3, Un$1 = 2147483648, Vt$1 = class Vt {
  constructor() {
    this.cells = new Uint32Array(0), this.lineLengths = new Uint32Array(0), this.selection = Nn();
  }
  resize(e, t) {
    let n = e * t * Ce$1;
    n !== this.cells.length && (this.cells = new Uint32Array(n), this.lineLengths = new Uint32Array(t));
  }
  clear() {
    this.cells.fill(0, 0), this.lineLengths.fill(0, 0);
  }
};
var ss$1 = `#version 300 es
layout (location = 0) in vec2 a_position;
layout (location = 1) in vec2 a_size;
layout (location = 2) in vec4 a_color;
layout (location = 3) in vec2 a_unitquad;

uniform mat4 u_projection;

out vec4 v_color;

void main() {
  vec2 zeroToOne = a_position + (a_unitquad * a_size);
  gl_Position = u_projection * vec4(zeroToOne, 0.0, 1.0);
  v_color = a_color;
}`, os$1 = `#version 300 es
precision lowp float;

in vec4 v_color;

out vec4 outColor;

void main() {
  outColor = v_color;
}`, Ee$1 = 8, Pi$1 = Ee$1 * Float32Array.BYTES_PER_ELEMENT, as$1 = 20 * Ee$1, zt$1 = class zt {
  constructor() {
    this.attributes = new Float32Array(as$1), this.count = 0;
  }
}, xe$1 = 0, Hn$1 = 0, Wn$1 = 0, Gn$1 = 0, $n$1 = 0, Kn$1 = 0, Vn$1 = 0, qt = class extends B$1 {
  constructor(t, n, s15, o2) {
    super();
    this._terminal = t;
    this._gl = n;
    this._dimensions = s15;
    this._themeService = o2;
    this._vertices = new zt$1();
    this._verticesCursor = new zt$1();
    let r8 = this._gl;
    this._program = F$1($t$1(r8, ss$1, os$1)), this._register(O(() => r8.deleteProgram(this._program))), this._projectionLocation = F$1(r8.getUniformLocation(this._program, "u_projection")), this._vertexArrayObject = r8.createVertexArray(), r8.bindVertexArray(this._vertexArrayObject);
    let a = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), l2 = r8.createBuffer();
    this._register(O(() => r8.deleteBuffer(l2))), r8.bindBuffer(r8.ARRAY_BUFFER, l2), r8.bufferData(r8.ARRAY_BUFFER, a, r8.STATIC_DRAW), r8.enableVertexAttribArray(3), r8.vertexAttribPointer(3, 2, this._gl.FLOAT, false, 0, 0);
    let u = new Uint8Array([0, 1, 2, 3]), c = r8.createBuffer();
    this._register(O(() => r8.deleteBuffer(c))), r8.bindBuffer(r8.ELEMENT_ARRAY_BUFFER, c), r8.bufferData(r8.ELEMENT_ARRAY_BUFFER, u, r8.STATIC_DRAW), this._attributesBuffer = F$1(r8.createBuffer()), this._register(O(() => r8.deleteBuffer(this._attributesBuffer))), r8.bindBuffer(r8.ARRAY_BUFFER, this._attributesBuffer), r8.enableVertexAttribArray(0), r8.vertexAttribPointer(0, 2, r8.FLOAT, false, Pi$1, 0), r8.vertexAttribDivisor(0, 1), r8.enableVertexAttribArray(1), r8.vertexAttribPointer(1, 2, r8.FLOAT, false, Pi$1, 2 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(1, 1), r8.enableVertexAttribArray(2), r8.vertexAttribPointer(2, 4, r8.FLOAT, false, Pi$1, 4 * Float32Array.BYTES_PER_ELEMENT), r8.vertexAttribDivisor(2, 1), this._updateCachedColors(o2.colors), this._register(this._themeService.onChangeColors((d) => {
      this._updateCachedColors(d), this._updateViewportRectangle();
    }));
  }
  renderBackgrounds() {
    this._renderVertices(this._vertices);
  }
  renderCursor() {
    this._renderVertices(this._verticesCursor);
  }
  _renderVertices(t) {
    let n = this._gl;
    n.useProgram(this._program), n.bindVertexArray(this._vertexArrayObject), n.uniformMatrix4fv(this._projectionLocation, false, Gt$1), n.bindBuffer(n.ARRAY_BUFFER, this._attributesBuffer), n.bufferData(n.ARRAY_BUFFER, t.attributes, n.DYNAMIC_DRAW), n.drawElementsInstanced(this._gl.TRIANGLE_STRIP, 4, n.UNSIGNED_BYTE, 0, t.count);
  }
  handleResize() {
    this._updateViewportRectangle();
  }
  setDimensions(t) {
    this._dimensions = t;
  }
  _updateCachedColors(t) {
    this._bgFloat = this._colorToFloat32Array(t.background), this._cursorFloat = this._colorToFloat32Array(t.cursor);
  }
  _updateViewportRectangle() {
    this._addRectangleFloat(this._vertices.attributes, 0, 0, 0, this._terminal.cols * this._dimensions.device.cell.width, this._terminal.rows * this._dimensions.device.cell.height, this._bgFloat);
  }
  updateBackgrounds(t) {
    let n = this._terminal, s15 = this._vertices, o2 = 1, r8, a, l2, u, c, d, h2, f, I2, L3, M3;
    for (r8 = 0; r8 < n.rows; r8++) {
      for (l2 = -1, u = 0, c = 0, d = false, a = 0; a < n.cols; a++) h2 = (r8 * n.cols + a) * Ce$1, f = t.cells[h2 + ze], I2 = t.cells[h2 + qe$1], L3 = !!(I2 & 67108864), (f !== u || I2 !== c && (d || L3)) && ((u !== 0 || d && c !== 0) && (M3 = o2++ * Ee$1, this._updateRectangle(s15, M3, c, u, l2, a, r8)), l2 = a, u = f, c = I2, d = L3);
      (u !== 0 || d && c !== 0) && (M3 = o2++ * Ee$1, this._updateRectangle(s15, M3, c, u, l2, n.cols, r8));
    }
    s15.count = o2;
  }
  updateCursor(t) {
    let n = this._verticesCursor, s15 = t.cursor;
    if (!s15 || s15.style === "block") {
      n.count = 0;
      return;
    }
    let o2, r8 = 0;
    (s15.style === "bar" || s15.style === "outline") && (o2 = r8++ * Ee$1, this._addRectangleFloat(n.attributes, o2, s15.x * this._dimensions.device.cell.width, s15.y * this._dimensions.device.cell.height, s15.style === "bar" ? s15.dpr * s15.cursorWidth : s15.dpr, this._dimensions.device.cell.height, this._cursorFloat)), (s15.style === "underline" || s15.style === "outline") && (o2 = r8++ * Ee$1, this._addRectangleFloat(n.attributes, o2, s15.x * this._dimensions.device.cell.width, (s15.y + 1) * this._dimensions.device.cell.height - s15.dpr, s15.width * this._dimensions.device.cell.width, s15.dpr, this._cursorFloat)), s15.style === "outline" && (o2 = r8++ * Ee$1, this._addRectangleFloat(n.attributes, o2, s15.x * this._dimensions.device.cell.width, s15.y * this._dimensions.device.cell.height, s15.width * this._dimensions.device.cell.width, s15.dpr, this._cursorFloat), o2 = r8++ * Ee$1, this._addRectangleFloat(n.attributes, o2, (s15.x + s15.width) * this._dimensions.device.cell.width - s15.dpr, s15.y * this._dimensions.device.cell.height, s15.dpr, this._dimensions.device.cell.height, this._cursorFloat)), n.count = r8;
  }
  _updateRectangle(t, n, s15, o2, r8, a, l2) {
    if (s15 & 67108864) switch (s15 & 50331648) {
      case 16777216:
      case 33554432:
        xe$1 = this._themeService.colors.ansi[s15 & 255].rgba;
        break;
      case 50331648:
        xe$1 = (s15 & 16777215) << 8;
        break;
      case 0:
      default:
        xe$1 = this._themeService.colors.foreground.rgba;
    }
    else switch (o2 & 50331648) {
      case 16777216:
      case 33554432:
        xe$1 = this._themeService.colors.ansi[o2 & 255].rgba;
        break;
      case 50331648:
        xe$1 = (o2 & 16777215) << 8;
        break;
      case 0:
      default:
        xe$1 = this._themeService.colors.background.rgba;
    }
    t.attributes.length < n + 4 && (t.attributes = Bn(t.attributes, this._terminal.rows * this._terminal.cols * Ee$1)), Hn$1 = r8 * this._dimensions.device.cell.width, Wn$1 = l2 * this._dimensions.device.cell.height, Gn$1 = (xe$1 >> 24 & 255) / 255, $n$1 = (xe$1 >> 16 & 255) / 255, Kn$1 = (xe$1 >> 8 & 255) / 255, Vn$1 = 1, this._addRectangle(t.attributes, n, Hn$1, Wn$1, (a - r8) * this._dimensions.device.cell.width, this._dimensions.device.cell.height, Gn$1, $n$1, Kn$1, Vn$1);
  }
  _addRectangle(t, n, s15, o2, r8, a, l2, u, c, d) {
    t[n] = s15 / this._dimensions.device.canvas.width, t[n + 1] = o2 / this._dimensions.device.canvas.height, t[n + 2] = r8 / this._dimensions.device.canvas.width, t[n + 3] = a / this._dimensions.device.canvas.height, t[n + 4] = l2, t[n + 5] = u, t[n + 6] = c, t[n + 7] = d;
  }
  _addRectangleFloat(t, n, s15, o2, r8, a, l2) {
    t[n] = s15 / this._dimensions.device.canvas.width, t[n + 1] = o2 / this._dimensions.device.canvas.height, t[n + 2] = r8 / this._dimensions.device.canvas.width, t[n + 3] = a / this._dimensions.device.canvas.height, t[n + 4] = l2[0], t[n + 5] = l2[1], t[n + 6] = l2[2], t[n + 7] = l2[3];
  }
  _colorToFloat32Array(t) {
    return new Float32Array([(t.rgba >> 24 & 255) / 255, (t.rgba >> 16 & 255) / 255, (t.rgba >> 8 & 255) / 255, (t.rgba & 255) / 255]);
  }
};
var jt$1 = class jt extends B$1 {
  constructor(t, n, s15, o2, r8, a, l2, u) {
    super();
    this._container = n;
    this._alpha = r8;
    this._coreBrowserService = a;
    this._optionsService = l2;
    this._themeService = u;
    this._deviceCharWidth = 0;
    this._deviceCharHeight = 0;
    this._deviceCellWidth = 0;
    this._deviceCellHeight = 0;
    this._deviceCharLeft = 0;
    this._deviceCharTop = 0;
    this._canvas = this._coreBrowserService.mainDocument.createElement("canvas"), this._canvas.classList.add(`xterm-${s15}-layer`), this._canvas.style.zIndex = o2.toString(), this._initCanvas(), this._container.appendChild(this._canvas), this._register(this._themeService.onChangeColors((c) => {
      this._refreshCharAtlas(t, c), this.reset(t);
    })), this._register(O(() => {
      this._canvas.remove();
    }));
  }
  _initCanvas() {
    this._ctx = F$1(this._canvas.getContext("2d", { alpha: this._alpha })), this._alpha || this._clearAll();
  }
  handleBlur(t) {
  }
  handleFocus(t) {
  }
  handleCursorMove(t) {
  }
  handleGridChanged(t, n, s15) {
  }
  handleSelectionChanged(t, n, s15, o2 = false) {
  }
  _setTransparency(t, n) {
    if (n === this._alpha) return;
    let s15 = this._canvas;
    this._alpha = n, this._canvas = this._canvas.cloneNode(), this._initCanvas(), this._container.replaceChild(this._canvas, s15), this._refreshCharAtlas(t, this._themeService.colors), this.handleGridChanged(t, 0, t.rows - 1);
  }
  _refreshCharAtlas(t, n) {
    this._deviceCharWidth <= 0 && this._deviceCharHeight <= 0 || (this._charAtlas = Nt$1(t, this._optionsService.rawOptions, n, this._deviceCellWidth, this._deviceCellHeight, this._deviceCharWidth, this._deviceCharHeight, this._coreBrowserService.dpr, 2048), this._charAtlas.warmUp());
  }
  resize(t, n) {
    this._deviceCellWidth = n.device.cell.width, this._deviceCellHeight = n.device.cell.height, this._deviceCharWidth = n.device.char.width, this._deviceCharHeight = n.device.char.height, this._deviceCharLeft = n.device.char.left, this._deviceCharTop = n.device.char.top, this._canvas.width = n.device.canvas.width, this._canvas.height = n.device.canvas.height, this._canvas.style.width = `${n.css.canvas.width}px`, this._canvas.style.height = `${n.css.canvas.height}px`, this._alpha || this._clearAll(), this._refreshCharAtlas(t, this._themeService.colors);
  }
  _fillBottomLineAtCells(t, n, s15 = 1) {
    this._ctx.fillRect(t * this._deviceCellWidth, (n + 1) * this._deviceCellHeight - this._coreBrowserService.dpr - 1, s15 * this._deviceCellWidth, this._coreBrowserService.dpr);
  }
  _clearAll() {
    this._alpha ? this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height) : (this._ctx.fillStyle = this._themeService.colors.background.css, this._ctx.fillRect(0, 0, this._canvas.width, this._canvas.height));
  }
  _clearCells(t, n, s15, o2) {
    this._alpha ? this._ctx.clearRect(t * this._deviceCellWidth, n * this._deviceCellHeight, s15 * this._deviceCellWidth, o2 * this._deviceCellHeight) : (this._ctx.fillStyle = this._themeService.colors.background.css, this._ctx.fillRect(t * this._deviceCellWidth, n * this._deviceCellHeight, s15 * this._deviceCellWidth, o2 * this._deviceCellHeight));
  }
  _fillCharTrueColor(t, n, s15, o2) {
    this._ctx.font = this._getFont(t, false, false), this._ctx.textBaseline = St$1, this._clipCell(s15, o2, n.getWidth()), this._ctx.fillText(n.getChars(), s15 * this._deviceCellWidth + this._deviceCharLeft, o2 * this._deviceCellHeight + this._deviceCharTop + this._deviceCharHeight);
  }
  _clipCell(t, n, s15) {
    this._ctx.beginPath(), this._ctx.rect(t * this._deviceCellWidth, n * this._deviceCellHeight, s15 * this._deviceCellWidth, this._deviceCellHeight), this._ctx.clip();
  }
  _getFont(t, n, s15) {
    let o2 = n ? t.options.fontWeightBold : t.options.fontWeight;
    return `${s15 ? "italic" : ""} ${o2} ${t.options.fontSize * this._coreBrowserService.dpr}px ${t.options.fontFamily}`;
  }
};
var Xt$1 = class Xt extends jt$1 {
  constructor(e, t, n, s15, o2, r8, a) {
    super(n, e, "link", t, true, o2, r8, a), this._register(s15.onShowLinkUnderline((l2) => this._handleShowLinkUnderline(l2))), this._register(s15.onHideLinkUnderline((l2) => this._handleHideLinkUnderline(l2)));
  }
  resize(e, t) {
    super.resize(e, t), this._state = void 0;
  }
  reset(e) {
    this._clearCurrentLink();
  }
  _clearCurrentLink() {
    if (this._state) {
      this._clearCells(this._state.x1, this._state.y1, this._state.cols - this._state.x1, 1);
      let e = this._state.y2 - this._state.y1 - 1;
      e > 0 && this._clearCells(0, this._state.y1 + 1, this._state.cols, e), this._clearCells(0, this._state.y2, this._state.x2, 1), this._state = void 0;
    }
  }
  _handleShowLinkUnderline(e) {
    if (e.fg === 257 ? this._ctx.fillStyle = this._themeService.colors.background.css : e.fg !== void 0 && Fn$1(e.fg) ? this._ctx.fillStyle = this._themeService.colors.ansi[e.fg].css : this._ctx.fillStyle = this._themeService.colors.foreground.css, e.y1 === e.y2) this._fillBottomLineAtCells(e.x1, e.y1, e.x2 - e.x1);
    else {
      this._fillBottomLineAtCells(e.x1, e.y1, e.cols - e.x1);
      for (let t = e.y1 + 1; t < e.y2; t++) this._fillBottomLineAtCells(0, t, e.cols);
      this._fillBottomLineAtCells(0, e.y2, e.x2);
    }
    this._state = e;
  }
  _handleHideLinkUnderline(e) {
    this._clearCurrentLink();
  }
};
var te2 = typeof window == "object" ? window : globalThis;
var Zt$1 = class Zt {
  constructor() {
    this.mapWindowIdToZoomLevel = /* @__PURE__ */ new Map();
    this._onDidChangeZoomLevel = new D$1();
    this.onDidChangeZoomLevel = this._onDidChangeZoomLevel.event;
    this.mapWindowIdToZoomFactor = /* @__PURE__ */ new Map();
    this._onDidChangeFullscreen = new D$1();
    this.onDidChangeFullscreen = this._onDidChangeFullscreen.event;
    this.mapWindowIdToFullScreen = /* @__PURE__ */ new Map();
  }
  getZoomLevel(e) {
    return this.mapWindowIdToZoomLevel.get(this.getWindowId(e)) ?? 0;
  }
  setZoomLevel(e, t) {
    if (this.getZoomLevel(t) === e) return;
    let n = this.getWindowId(t);
    this.mapWindowIdToZoomLevel.set(n, e), this._onDidChangeZoomLevel.fire(n);
  }
  getZoomFactor(e) {
    return this.mapWindowIdToZoomFactor.get(this.getWindowId(e)) ?? 1;
  }
  setZoomFactor(e, t) {
    this.mapWindowIdToZoomFactor.set(this.getWindowId(t), e);
  }
  setFullscreen(e, t) {
    if (this.isFullscreen(t) === e) return;
    let n = this.getWindowId(t);
    this.mapWindowIdToFullScreen.set(n, e), this._onDidChangeFullscreen.fire(n);
  }
  isFullscreen(e) {
    return !!this.mapWindowIdToFullScreen.get(this.getWindowId(e));
  }
  getWindowId(e) {
    return e.vscodeWindowId;
  }
};
Zt$1.INSTANCE = new Zt$1();
var Qt$1 = Zt$1;
function us$1(i8, e, t) {
  typeof e == "string" && (e = i8.matchMedia(e)), e.addEventListener("change", t);
}
Qt$1.INSTANCE.onDidChangeZoomLevel;
Qt$1.INSTANCE.onDidChangeFullscreen;
var je = typeof navigator == "object" ? navigator.userAgent : "";
je.indexOf("Firefox") >= 0;
je.indexOf("AppleWebKit") >= 0;
var zn$1 = je.indexOf("Chrome") >= 0;
!zn$1 && je.indexOf("Safari") >= 0;
je.indexOf("Electron/") >= 0;
je.indexOf("Android") >= 0;
var Yt$1 = false;
if (typeof te2.matchMedia == "function") {
  let i8 = te2.matchMedia("(display-mode: standalone) or (display-mode: window-controls-overlay)"), e = te2.matchMedia("(display-mode: fullscreen)");
  Yt$1 = i8.matches, us$1(te2, i8, ({ matches: t }) => {
    Yt$1 && e.matches || (Yt$1 = t);
  });
}
var Xe$1 = "en", ti$1 = false, Xn = false, ei$1, ii$1 = Xe$1, jn$1 = Xe$1, ms$1, ye$1, Ie$1 = globalThis, re$1;
typeof Ie$1.vscode < "u" && typeof Ie$1.vscode.process < "u" ? re$1 = Ie$1.vscode.process : typeof process < "u" && typeof ((_d = process == null ? void 0 : process.versions) == null ? void 0 : _d.node) == "string" && (re$1 = process);
var Qn$1 = typeof ((_e3 = re$1 == null ? void 0 : re$1.versions) == null ? void 0 : _e3.electron) == "string", _s$1 = Qn$1 && (re$1 == null ? void 0 : re$1.type) === "renderer";
if (typeof re$1 == "object") {
  re$1.platform === "win32", re$1.platform === "darwin", ti$1 = re$1.platform === "linux", ti$1 && !!re$1.env.SNAP && !!re$1.env.SNAP_REVISION, !!re$1.env.CI || !!re$1.env.BUILD_ARTIFACTSTAGINGDIRECTORY, ei$1 = Xe$1, ii$1 = Xe$1;
  let i8 = re$1.env.VSCODE_NLS_CONFIG;
  if (i8) try {
    let e = JSON.parse(i8);
    ei$1 = e.userLocale, jn$1 = e.osLocale, ii$1 = e.resolvedLanguage || Xe$1, ms$1 = (_f = e.languagePack) == null ? void 0 : _f.translationsConfigFile;
  } catch {
  }
  Xn = true;
} else typeof navigator == "object" && !_s$1 ? (ye$1 = navigator.userAgent, ye$1.indexOf("Windows") >= 0, ye$1.indexOf("Macintosh") >= 0, (ye$1.indexOf("Macintosh") >= 0 || ye$1.indexOf("iPad") >= 0 || ye$1.indexOf("iPhone") >= 0) && !!navigator.maxTouchPoints && navigator.maxTouchPoints > 0, ti$1 = ye$1.indexOf("Linux") >= 0, (ye$1 == null ? void 0 : ye$1.indexOf("Mobi")) >= 0, ii$1 = globalThis._VSCODE_NLS_LANGUAGE || Xe$1, ei$1 = navigator.language.toLowerCase(), jn$1 = ei$1) : console.error("Unable to resolve platform.");
var ri$1 = Xn;
var _e$1 = ye$1, Me2 = ii$1, vs$1;
((n) => {
  function i8() {
    return Me2;
  }
  n.value = i8;
  function e() {
    return Me2.length === 2 ? Me2 === "en" : Me2.length >= 3 ? Me2[0] === "e" && Me2[1] === "n" && Me2[2] === "-" : false;
  }
  n.isDefaultVariant = e;
  function t() {
    return Me2 === "en";
  }
  n.isDefault = t;
})(vs$1 || (vs$1 = {}));
var Ts$1 = typeof Ie$1.postMessage == "function" && !Ie$1.importScripts;
(() => {
  if (Ts$1) {
    let i8 = [];
    Ie$1.addEventListener("message", (t) => {
      if (t.data && t.data.vscodeScheduleAsyncWork) for (let n = 0, s15 = i8.length; n < s15; n++) {
        let o2 = i8[n];
        if (o2.id === t.data.vscodeScheduleAsyncWork) {
          i8.splice(n, 1), o2.callback();
          return;
        }
      }
    });
    let e = 0;
    return (t) => {
      let n = ++e;
      i8.push({ id: n, callback: t }), Ie$1.postMessage({ vscodeScheduleAsyncWork: n }, "*");
    };
  }
  return (i8) => setTimeout(i8);
})();
var gs$1 = !!(_e$1 && _e$1.indexOf("Chrome") >= 0);
!!(_e$1 && _e$1.indexOf("Firefox") >= 0);
!!(!gs$1 && _e$1 && _e$1.indexOf("Safari") >= 0);
!!(_e$1 && _e$1.indexOf("Edg/") >= 0);
!!(_e$1 && _e$1.indexOf("Android") >= 0);
var Ae$1 = typeof navigator == "object" ? navigator : {};
({ clipboard: { writeText: ri$1 || document.queryCommandSupported && document.queryCommandSupported("copy") || !!(Ae$1 && Ae$1.clipboard && Ae$1.clipboard.writeText), readText: ri$1 || !!(Ae$1 && Ae$1.clipboard && Ae$1.clipboard.readText) } });
var dt = class {
  constructor() {
    this._keyCodeToStr = [], this._strToKeyCode = /* @__PURE__ */ Object.create(null);
  }
  define(e, t) {
    this._keyCodeToStr[e] = t, this._strToKeyCode[t.toLowerCase()] = e;
  }
  keyCodeToStr(e) {
    return this._keyCodeToStr[e];
  }
  strToKeyCode(e) {
    return this._strToKeyCode[e.toLowerCase()] || 0;
  }
}, Hi$1 = new dt(), Jn$1 = new dt(), er$1 = new dt();
new Array(230);
var tr$1;
((r8) => {
  function i8(a) {
    return Hi$1.keyCodeToStr(a);
  }
  r8.toString = i8;
  function e(a) {
    return Hi$1.strToKeyCode(a);
  }
  r8.fromString = e;
  function t(a) {
    return Jn$1.keyCodeToStr(a);
  }
  r8.toUserSettingsUS = t;
  function n(a) {
    return er$1.keyCodeToStr(a);
  }
  r8.toUserSettingsGeneral = n;
  function s15(a) {
    return Jn$1.strToKeyCode(a) || er$1.strToKeyCode(a);
  }
  r8.fromUserSettings = s15;
  function o2(a) {
    if (a >= 98 && a <= 113) return null;
    switch (a) {
      case 16:
        return "Up";
      case 18:
        return "Down";
      case 15:
        return "Left";
      case 17:
        return "Right";
    }
    return Hi$1.keyCodeToStr(a);
  }
  r8.toElectronAccelerator = o2;
})(tr$1 || (tr$1 = {}));
var nr$1 = Object.freeze(function(i8, e) {
  let t = setTimeout(i8.bind(e), 0);
  return { dispose() {
    clearTimeout(t);
  } };
}), Is$1;
((n) => {
  function i8(s15) {
    return s15 === n.None || s15 === n.Cancelled || s15 instanceof Wi$1 ? true : !s15 || typeof s15 != "object" ? false : typeof s15.isCancellationRequested == "boolean" && typeof s15.onCancellationRequested == "function";
  }
  n.isCancellationToken = i8, n.None = Object.freeze({ isCancellationRequested: false, onCancellationRequested: ee$1.None }), n.Cancelled = Object.freeze({ isCancellationRequested: true, onCancellationRequested: nr$1 });
})(Is$1 || (Is$1 = {}));
var Wi$1 = class Wi {
  constructor() {
    this._isCancelled = false;
    this._emitter = null;
  }
  cancel() {
    this._isCancelled || (this._isCancelled = true, this._emitter && (this._emitter.fire(void 0), this.dispose()));
  }
  get isCancellationRequested() {
    return this._isCancelled;
  }
  get onCancellationRequested() {
    return this._isCancelled ? nr$1 : (this._emitter || (this._emitter = new D$1()), this._emitter.event);
  }
  dispose() {
    this._emitter && (this._emitter.dispose(), this._emitter = null);
  }
};
var Rs$1;
((t) => {
  async function i8(n) {
    let s15, o2 = await Promise.all(n.map((r8) => r8.then((a) => a, (a) => {
      s15 || (s15 = a);
    })));
    if (typeof s15 < "u") throw s15;
    return o2;
  }
  t.settled = i8;
  function e(n) {
    return new Promise(async (s15, o2) => {
      try {
        await n(s15, o2);
      } catch (r8) {
        o2(r8);
      }
    });
  }
  t.withAsyncBody = e;
})(Rs$1 || (Rs$1 = {}));
var Q$1 = class Q {
  static fromArray(e) {
    return new Q((t) => {
      t.emitMany(e);
    });
  }
  static fromPromise(e) {
    return new Q(async (t) => {
      t.emitMany(await e);
    });
  }
  static fromPromises(e) {
    return new Q(async (t) => {
      await Promise.all(e.map(async (n) => t.emitOne(await n)));
    });
  }
  static merge(e) {
    return new Q(async (t) => {
      await Promise.all(e.map(async (n) => {
        for await (let s15 of n) t.emitOne(s15);
      }));
    });
  }
  constructor(e, t) {
    this._state = 0, this._results = [], this._error = null, this._onReturn = t, this._onStateChanged = new D$1(), queueMicrotask(async () => {
      let n = { emitOne: (s15) => this.emitOne(s15), emitMany: (s15) => this.emitMany(s15), reject: (s15) => this.reject(s15) };
      try {
        await Promise.resolve(e(n)), this.resolve();
      } catch (s15) {
        this.reject(s15);
      } finally {
        n.emitOne = void 0, n.emitMany = void 0, n.reject = void 0;
      }
    });
  }
  [Symbol.asyncIterator]() {
    let e = 0;
    return { next: async () => {
      do {
        if (this._state === 2) throw this._error;
        if (e < this._results.length) return { done: false, value: this._results[e++] };
        if (this._state === 1) return { done: true, value: void 0 };
        await ee$1.toPromise(this._onStateChanged.event);
      } while (true);
    }, return: async () => {
      var _a2;
      return (_a2 = this._onReturn) == null ? void 0 : _a2.call(this), { done: true, value: void 0 };
    } };
  }
  static map(e, t) {
    return new Q(async (n) => {
      for await (let s15 of e) n.emitOne(t(s15));
    });
  }
  map(e) {
    return Q.map(this, e);
  }
  static filter(e, t) {
    return new Q(async (n) => {
      for await (let s15 of e) t(s15) && n.emitOne(s15);
    });
  }
  filter(e) {
    return Q.filter(this, e);
  }
  static coalesce(e) {
    return Q.filter(e, (t) => !!t);
  }
  coalesce() {
    return Q.coalesce(this);
  }
  static async toPromise(e) {
    let t = [];
    for await (let n of e) t.push(n);
    return t;
  }
  toPromise() {
    return Q.toPromise(this);
  }
  emitOne(e) {
    this._state === 0 && (this._results.push(e), this._onStateChanged.fire());
  }
  emitMany(e) {
    this._state === 0 && (this._results = this._results.concat(e), this._onStateChanged.fire());
  }
  resolve() {
    this._state === 0 && (this._state = 1, this._onStateChanged.fire());
  }
  reject(e) {
    this._state === 0 && (this._state = 2, this._error = e, this._onStateChanged.fire());
  }
};
Q$1.EMPTY = Q$1.fromArray([]);
var { getWindow: Fs$1 } = (function() {
  let i8 = /* @__PURE__ */ new Map();
  let e = { window: te2, disposables: new fe$1() };
  i8.set(te2.vscodeWindowId, e);
  let t = new D$1(), n = new D$1(), s15 = new D$1();
  function o2(r8, a) {
    return (typeof r8 == "number" ? i8.get(r8) : void 0) ?? (a ? e : void 0);
  }
  return { onDidRegisterWindow: t.event, onWillUnregisterWindow: s15.event, onDidUnregisterWindow: n.event, registerWindow(r8) {
    if (i8.has(r8.vscodeWindowId)) return B$1.None;
    let a = new fe$1(), l2 = { window: r8, disposables: a.add(new fe$1()) };
    return i8.set(r8.vscodeWindowId, l2), a.add(O(() => {
      i8.delete(r8.vscodeWindowId), n.fire(r8);
    })), a.add(li$1(r8, Ps$1.BEFORE_UNLOAD, () => {
      s15.fire(r8);
    })), t.fire(l2), a;
  }, getWindows() {
    return i8.values();
  }, getWindowsCount() {
    return i8.size;
  }, getWindowId(r8) {
    return r8.vscodeWindowId;
  }, hasWindow(r8) {
    return i8.has(r8);
  }, getWindowById: o2, getWindow(r8) {
    var _a2;
    let a = r8;
    if ((_a2 = a == null ? void 0 : a.ownerDocument) == null ? void 0 : _a2.defaultView) return a.ownerDocument.defaultView.window;
    let l2 = r8;
    return (l2 == null ? void 0 : l2.view) ? l2.view.window : te2;
  }, getDocument(r8) {
    return Fs$1(r8).document;
  } };
})();
var Vi$1 = class Vi {
  constructor(e, t, n, s15) {
    this._node = e, this._type = t, this._handler = n, this._options = s15 || false, this._node.addEventListener(this._type, this._handler, this._options);
  }
  dispose() {
    this._handler && (this._node.removeEventListener(this._type, this._handler, this._options), this._node = null, this._handler = null);
  }
};
function li$1(i8, e, t, n) {
  return new Vi$1(i8, e, t, n);
}
var Ps$1 = { BEFORE_UNLOAD: "beforeunload" };
var ui$1 = class ui extends B$1 {
  constructor(t, n, s15, o2, r8, a, l2, u, c) {
    super();
    this._terminal = t;
    this._characterJoinerService = n;
    this._charSizeService = s15;
    this._coreBrowserService = o2;
    this._coreService = r8;
    this._decorationService = a;
    this._optionsService = l2;
    this._themeService = u;
    this._cursorBlinkStateManager = new be$1();
    this._charAtlasDisposable = this._register(new be$1());
    this._observerDisposable = this._register(new be$1());
    this._model = new Vt$1();
    this._workCell = new at$1();
    this._workCell2 = new at$1();
    this._rectangleRenderer = this._register(new be$1());
    this._glyphRenderer = this._register(new be$1());
    this._onChangeTextureAtlas = this._register(new D$1());
    this.onChangeTextureAtlas = this._onChangeTextureAtlas.event;
    this._onAddTextureAtlasCanvas = this._register(new D$1());
    this.onAddTextureAtlasCanvas = this._onAddTextureAtlasCanvas.event;
    this._onRemoveTextureAtlasCanvas = this._register(new D$1());
    this.onRemoveTextureAtlasCanvas = this._onRemoveTextureAtlasCanvas.event;
    this._onRequestRedraw = this._register(new D$1());
    this.onRequestRedraw = this._onRequestRedraw.event;
    this._onContextLoss = this._register(new D$1());
    this.onContextLoss = this._onContextLoss.event;
    this._canvas = this._coreBrowserService.mainDocument.createElement("canvas");
    let d = { antialias: false, depth: false, preserveDrawingBuffer: c };
    if (this._gl = this._canvas.getContext("webgl2", d), !this._gl) throw new Error("WebGL2 not supported " + this._gl);
    this._register(this._themeService.onChangeColors(() => this._handleColorChange())), this._cellColorResolver = new At(this._terminal, this._optionsService, this._model.selection, this._decorationService, this._coreBrowserService, this._themeService), this._core = this._terminal._core, this._renderLayers = [new Xt$1(this._core.screenElement, 2, this._terminal, this._core.linkifier, this._coreBrowserService, l2, this._themeService)], this.dimensions = _n$1(), this._devicePixelRatio = this._coreBrowserService.dpr, this._updateDimensions(), this._updateCursorBlink(), this._register(l2.onOptionChange(() => this._handleOptionsChanged())), this._deviceMaxTextureSize = this._gl.getParameter(this._gl.MAX_TEXTURE_SIZE), this._register(li$1(this._canvas, "webglcontextlost", (h2) => {
      console.log("webglcontextlost event received"), h2.preventDefault(), this._contextRestorationTimeout = setTimeout(() => {
        this._contextRestorationTimeout = void 0, console.warn("webgl context not restored; firing onContextLoss"), this._onContextLoss.fire(h2);
      }, 3e3);
    })), this._register(li$1(this._canvas, "webglcontextrestored", (h2) => {
      console.warn("webglcontextrestored event received"), clearTimeout(this._contextRestorationTimeout), this._contextRestorationTimeout = void 0, Ai$1(this._terminal), this._initializeWebGLState(), this._requestRedrawViewport();
    })), this._observerDisposable.value = Si$1(this._canvas, this._coreBrowserService.window, (h2, f) => this._setCanvasDevicePixelDimensions(h2, f)), this._register(this._coreBrowserService.onWindowChange((h2) => {
      this._observerDisposable.value = Si$1(this._canvas, h2, (f, I2) => this._setCanvasDevicePixelDimensions(f, I2));
    })), this._core.screenElement.appendChild(this._canvas), [this._rectangleRenderer.value, this._glyphRenderer.value] = this._initializeWebGLState(), this._isAttached = this._core.screenElement.isConnected, this._register(O(() => {
      var _a2;
      for (let h2 of this._renderLayers) h2.dispose();
      (_a2 = this._canvas.parentElement) == null ? void 0 : _a2.removeChild(this._canvas), Ai$1(this._terminal);
    }));
  }
  get textureAtlas() {
    var _a2;
    return (_a2 = this._charAtlas) == null ? void 0 : _a2.pages[0].canvas;
  }
  _handleColorChange() {
    this._refreshCharAtlas(), this._clearModel(true);
  }
  handleDevicePixelRatioChange() {
    this._devicePixelRatio !== this._coreBrowserService.dpr && (this._devicePixelRatio = this._coreBrowserService.dpr, this.handleResize(this._terminal.cols, this._terminal.rows));
  }
  handleResize(t, n) {
    var _a2, _b2, _c3, _d2;
    this._updateDimensions(), this._model.resize(this._terminal.cols, this._terminal.rows);
    for (let s15 of this._renderLayers) s15.resize(this._terminal, this.dimensions);
    this._canvas.width = this.dimensions.device.canvas.width, this._canvas.height = this.dimensions.device.canvas.height, this._canvas.style.width = `${this.dimensions.css.canvas.width}px`, this._canvas.style.height = `${this.dimensions.css.canvas.height}px`, this._core.screenElement.style.width = `${this.dimensions.css.canvas.width}px`, this._core.screenElement.style.height = `${this.dimensions.css.canvas.height}px`, (_a2 = this._rectangleRenderer.value) == null ? void 0 : _a2.setDimensions(this.dimensions), (_b2 = this._rectangleRenderer.value) == null ? void 0 : _b2.handleResize(), (_c3 = this._glyphRenderer.value) == null ? void 0 : _c3.setDimensions(this.dimensions), (_d2 = this._glyphRenderer.value) == null ? void 0 : _d2.handleResize(), this._refreshCharAtlas(), this._clearModel(false);
  }
  handleCharSizeChanged() {
    this.handleResize(this._terminal.cols, this._terminal.rows);
  }
  handleBlur() {
    var _a2;
    for (let t of this._renderLayers) t.handleBlur(this._terminal);
    (_a2 = this._cursorBlinkStateManager.value) == null ? void 0 : _a2.pause(), this._requestRedrawViewport();
  }
  handleFocus() {
    var _a2;
    for (let t of this._renderLayers) t.handleFocus(this._terminal);
    (_a2 = this._cursorBlinkStateManager.value) == null ? void 0 : _a2.resume(), this._requestRedrawViewport();
  }
  handleSelectionChanged(t, n, s15) {
    for (let o2 of this._renderLayers) o2.handleSelectionChanged(this._terminal, t, n, s15);
    this._model.selection.update(this._core, t, n, s15), this._requestRedrawViewport();
  }
  handleCursorMove() {
    var _a2;
    for (let t of this._renderLayers) t.handleCursorMove(this._terminal);
    (_a2 = this._cursorBlinkStateManager.value) == null ? void 0 : _a2.restartBlinkAnimation();
  }
  _handleOptionsChanged() {
    this._updateDimensions(), this._refreshCharAtlas(), this._updateCursorBlink();
  }
  _initializeWebGLState() {
    return this._rectangleRenderer.value = new qt(this._terminal, this._gl, this.dimensions, this._themeService), this._glyphRenderer.value = new Kt$1(this._terminal, this._gl, this.dimensions, this._optionsService), this.handleCharSizeChanged(), [this._rectangleRenderer.value, this._glyphRenderer.value];
  }
  _refreshCharAtlas() {
    var _a2;
    if (this.dimensions.device.char.width <= 0 && this.dimensions.device.char.height <= 0) {
      this._isAttached = false;
      return;
    }
    let t = Nt$1(this._terminal, this._optionsService.rawOptions, this._themeService.colors, this.dimensions.device.cell.width, this.dimensions.device.cell.height, this.dimensions.device.char.width, this.dimensions.device.char.height, this._coreBrowserService.dpr, this._deviceMaxTextureSize);
    this._charAtlas !== t && (this._onChangeTextureAtlas.fire(t.pages[0].canvas), this._charAtlasDisposable.value = It$1(ee$1.forward(t.onAddTextureAtlasCanvas, this._onAddTextureAtlasCanvas), ee$1.forward(t.onRemoveTextureAtlasCanvas, this._onRemoveTextureAtlasCanvas))), this._charAtlas = t, this._charAtlas.warmUp(), (_a2 = this._glyphRenderer.value) == null ? void 0 : _a2.setAtlas(this._charAtlas);
  }
  _clearModel(t) {
    var _a2;
    this._model.clear(), t && ((_a2 = this._glyphRenderer.value) == null ? void 0 : _a2.clear());
  }
  clearTextureAtlas() {
    var _a2;
    (_a2 = this._charAtlas) == null ? void 0 : _a2.clearTexture(), this._clearModel(true), this._requestRedrawViewport();
  }
  clear() {
    var _a2;
    this._clearModel(true);
    for (let t of this._renderLayers) t.reset(this._terminal);
    (_a2 = this._cursorBlinkStateManager.value) == null ? void 0 : _a2.restartBlinkAnimation(), this._updateCursorBlink();
  }
  renderRows(t, n) {
    var _a2;
    if (!this._isAttached) if (((_a2 = this._core.screenElement) == null ? void 0 : _a2.isConnected) && this._charSizeService.width && this._charSizeService.height) this._updateDimensions(), this._refreshCharAtlas(), this._isAttached = true;
    else return;
    for (let s15 of this._renderLayers) s15.handleGridChanged(this._terminal, t, n);
    !this._glyphRenderer.value || !this._rectangleRenderer.value || (this._glyphRenderer.value.beginFrame() ? (this._clearModel(true), this._updateModel(0, this._terminal.rows - 1)) : this._updateModel(t, n), this._rectangleRenderer.value.renderBackgrounds(), this._glyphRenderer.value.render(this._model), (!this._cursorBlinkStateManager.value || this._cursorBlinkStateManager.value.isCursorVisible) && this._rectangleRenderer.value.renderCursor());
  }
  _updateCursorBlink() {
    this._coreService.decPrivateModes.cursorBlink ?? this._terminal.options.cursorBlink ? this._cursorBlinkStateManager.value = new Ht(() => {
      this._requestRedrawCursor();
    }, this._coreBrowserService) : this._cursorBlinkStateManager.clear(), this._requestRedrawCursor();
  }
  _updateModel(t, n) {
    let s15 = this._core, o2 = this._workCell, r8, a, l2, u, c, d, h2 = 0, f = true, I2, L3, M3, q2, S2, W2, E, y, w2;
    t = mr$1(t, s15.rows - 1, 0), n = mr$1(n, s15.rows - 1, 0);
    let G4 = this._coreService.decPrivateModes.cursorStyle ?? s15.options.cursorStyle ?? "block", ue2 = this._terminal.buffer.active.baseY + this._terminal.buffer.active.cursorY, Se2 = ue2 - s15.buffer.ydisp, ce2 = Math.min(this._terminal.buffer.active.cursorX, s15.cols - 1), we3 = -1, A2 = this._coreService.isCursorInitialized && !this._coreService.isCursorHidden && (!this._cursorBlinkStateManager.value || this._cursorBlinkStateManager.value.isCursorVisible);
    this._model.cursor = void 0;
    let se3 = false;
    for (a = t; a <= n; a++) for (l2 = a + s15.buffer.ydisp, u = s15.buffer.lines.get(l2), this._model.lineLengths[a] = 0, M3 = ue2 === l2, h2 = 0, c = this._characterJoinerService.getJoinedCharacters(l2), y = 0; y < s15.cols; y++) {
      if (r8 = this._cellColorResolver.result.bg, u.loadCell(y, o2), y === 0 && (r8 = this._cellColorResolver.result.bg), d = false, f = y >= h2, I2 = y, c.length > 0 && y === c[0][0] && f) {
        L3 = c.shift();
        let v3 = this._model.selection.isCellSelected(this._terminal, L3[0], l2);
        for (E = L3[0] + 1; E < L3[1]; E++) f && (f = v3 === this._model.selection.isCellSelected(this._terminal, E, l2));
        f && (f = !M3 || ce2 < L3[0] || ce2 >= L3[1]), f ? (d = true, o2 = new Ci$1(o2, u.translateToString(true, L3[0], L3[1]), L3[1] - L3[0]), I2 = L3[1] - 1) : h2 = L3[1];
      }
      if (q2 = o2.getChars(), S2 = o2.getCode(), E = (a * s15.cols + y) * Ce$1, this._cellColorResolver.resolve(o2, y, l2, this.dimensions.device.cell.width), A2 && l2 === ue2 && (y === ce2 && (this._model.cursor = { x: ce2, y: Se2, width: o2.getWidth(), style: this._coreBrowserService.isFocused ? G4 : s15.options.cursorInactiveStyle, cursorWidth: s15.options.cursorWidth, dpr: this._devicePixelRatio }, we3 = ce2 + o2.getWidth() - 1), y >= ce2 && y <= we3 && (this._coreBrowserService.isFocused && G4 === "block" || this._coreBrowserService.isFocused === false && s15.options.cursorInactiveStyle === "block") && (this._cellColorResolver.result.fg = 50331648 | this._themeService.colors.cursorAccent.rgba >> 8 & 16777215, this._cellColorResolver.result.bg = 50331648 | this._themeService.colors.cursor.rgba >> 8 & 16777215)), S2 !== 0 && (this._model.lineLengths[a] = y + 1), !(this._model.cells[E] === S2 && this._model.cells[E + ze] === this._cellColorResolver.result.bg && this._model.cells[E + qe$1] === this._cellColorResolver.result.fg && this._model.cells[E + Ct$1] === this._cellColorResolver.result.ext) && (se3 = true, q2.length > 1 && (S2 |= Un$1), this._model.cells[E] = S2, this._model.cells[E + ze] = this._cellColorResolver.result.bg, this._model.cells[E + qe$1] = this._cellColorResolver.result.fg, this._model.cells[E + Ct$1] = this._cellColorResolver.result.ext, W2 = o2.getWidth(), this._glyphRenderer.value.updateCell(y, a, S2, this._cellColorResolver.result.bg, this._cellColorResolver.result.fg, this._cellColorResolver.result.ext, q2, W2, r8), d)) {
        for (o2 = this._workCell, y++; y <= I2; y++) w2 = (a * s15.cols + y) * Ce$1, this._glyphRenderer.value.updateCell(y, a, 0, 0, 0, 0, pn$1, 0, 0), this._model.cells[w2] = 0, this._model.cells[w2 + ze] = this._cellColorResolver.result.bg, this._model.cells[w2 + qe$1] = this._cellColorResolver.result.fg, this._model.cells[w2 + Ct$1] = this._cellColorResolver.result.ext;
        y--;
      }
    }
    se3 && this._rectangleRenderer.value.updateBackgrounds(this._model), this._rectangleRenderer.value.updateCursor(this._model);
  }
  _updateDimensions() {
    !this._charSizeService.width || !this._charSizeService.height || (this.dimensions.device.char.width = Math.floor(this._charSizeService.width * this._devicePixelRatio), this.dimensions.device.char.height = Math.ceil(this._charSizeService.height * this._devicePixelRatio), this.dimensions.device.cell.height = Math.floor(this.dimensions.device.char.height * this._optionsService.rawOptions.lineHeight), this.dimensions.device.char.top = this._optionsService.rawOptions.lineHeight === 1 ? 0 : Math.round((this.dimensions.device.cell.height - this.dimensions.device.char.height) / 2), this.dimensions.device.cell.width = this.dimensions.device.char.width + Math.round(this._optionsService.rawOptions.letterSpacing), this.dimensions.device.char.left = Math.floor(this._optionsService.rawOptions.letterSpacing / 2), this.dimensions.device.canvas.height = this._terminal.rows * this.dimensions.device.cell.height, this.dimensions.device.canvas.width = this._terminal.cols * this.dimensions.device.cell.width, this.dimensions.css.canvas.height = Math.round(this.dimensions.device.canvas.height / this._devicePixelRatio), this.dimensions.css.canvas.width = Math.round(this.dimensions.device.canvas.width / this._devicePixelRatio), this.dimensions.css.cell.height = this.dimensions.device.cell.height / this._devicePixelRatio, this.dimensions.css.cell.width = this.dimensions.device.cell.width / this._devicePixelRatio);
  }
  _setCanvasDevicePixelDimensions(t, n) {
    this._canvas.width === t && this._canvas.height === n || (this._canvas.width = t, this._canvas.height = n, this._requestRedrawViewport());
  }
  _requestRedrawViewport() {
    this._onRequestRedraw.fire({ start: 0, end: this._terminal.rows - 1 });
  }
  _requestRedrawCursor() {
    let t = this._terminal.buffer.active.cursorY;
    this._onRequestRedraw.fire({ start: t, end: t });
  }
}, Ci$1 = class Ci extends he$1 {
  constructor(t, n, s15) {
    super();
    this.content = 0;
    this.combinedData = "";
    this.fg = t.fg, this.bg = t.bg, this.combinedData = n, this._width = s15;
  }
  isCombined() {
    return 2097152;
  }
  getWidth() {
    return this._width;
  }
  getChars() {
    return this.combinedData;
  }
  getCode() {
    return 2097151;
  }
  setFromCharData(t) {
    throw new Error("not implemented");
  }
  getAsCharData() {
    return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
  }
};
function mr$1(i8, e, t = 0) {
  return Math.max(Math.min(i8, e), t);
}
var _r$1 = "di$target", br$1 = "di$dependencies", zi$1 = /* @__PURE__ */ new Map();
function pe$1(i8) {
  if (zi$1.has(i8)) return zi$1.get(i8);
  let e = function(t, n, s15) {
    if (arguments.length !== 3) throw new Error("@IServiceName-decorator can only be used to decorate a parameter");
    Us$1(e, t, s15);
  };
  return e._id = i8, zi$1.set(i8, e), e;
}
function Us$1(i8, e, t) {
  e[_r$1] === e ? e[br$1].push({ id: i8, index: t }) : (e[br$1] = [{ id: i8, index: t }], e[_r$1] = e);
}
pe$1("BufferService");
pe$1("CoreMouseService");
pe$1("CoreService");
pe$1("CharsetService");
pe$1("InstantiationService");
pe$1("LogService");
var vr$1 = pe$1("OptionsService");
pe$1("OscLinkService");
pe$1("UnicodeService");
pe$1("DecorationService");
var Hs$1 = { trace: 0, debug: 1, info: 2, warn: 3, error: 4, off: 5 }, Ws$1 = "xterm.js: ", ci$1 = class ci extends B$1 {
  constructor(t) {
    super();
    this._optionsService = t;
    this._logLevel = 5;
    this._updateLogLevel(), this._register(this._optionsService.onSpecificOptionChange("logLevel", () => this._updateLogLevel()));
  }
  get logLevel() {
    return this._logLevel;
  }
  _updateLogLevel() {
    this._logLevel = Hs$1[this._optionsService.rawOptions.logLevel];
  }
  _evalLazyOptionalParams(t) {
    for (let n = 0; n < t.length; n++) typeof t[n] == "function" && (t[n] = t[n]());
  }
  _log(t, n, s15) {
    this._evalLazyOptionalParams(s15), t.call(console, (this._optionsService.options.logger ? "" : Ws$1) + n, ...s15);
  }
  trace(t, ...n) {
    var _a2;
    this._logLevel <= 0 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.trace.bind(this._optionsService.options.logger)) ?? console.log, t, n);
  }
  debug(t, ...n) {
    var _a2;
    this._logLevel <= 1 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.debug.bind(this._optionsService.options.logger)) ?? console.log, t, n);
  }
  info(t, ...n) {
    var _a2;
    this._logLevel <= 2 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.info.bind(this._optionsService.options.logger)) ?? console.info, t, n);
  }
  warn(t, ...n) {
    var _a2;
    this._logLevel <= 3 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.warn.bind(this._optionsService.options.logger)) ?? console.warn, t, n);
  }
  error(t, ...n) {
    var _a2;
    this._logLevel <= 4 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.error.bind(this._optionsService.options.logger)) ?? console.error, t, n);
  }
};
ci$1 = Yi$1([Qi(0, vr$1)], ci$1);
var xr$1 = class xr extends B$1 {
  constructor(t) {
    if (vi$1 && hn$1() < 16) {
      let n = { antialias: false, depth: false, preserveDrawingBuffer: true };
      if (!document.createElement("canvas").getContext("webgl2", n)) throw new Error("Webgl2 is only supported on Safari 16 and above");
    }
    super();
    this._preserveDrawingBuffer = t;
    this._onChangeTextureAtlas = this._register(new D$1());
    this.onChangeTextureAtlas = this._onChangeTextureAtlas.event;
    this._onAddTextureAtlasCanvas = this._register(new D$1());
    this.onAddTextureAtlasCanvas = this._onAddTextureAtlasCanvas.event;
    this._onRemoveTextureAtlasCanvas = this._register(new D$1());
    this.onRemoveTextureAtlasCanvas = this._onRemoveTextureAtlasCanvas.event;
    this._onContextLoss = this._register(new D$1());
    this.onContextLoss = this._onContextLoss.event;
  }
  activate(t) {
    let n = t._core;
    if (!t.element) {
      this._register(n.onWillOpen(() => this.activate(t)));
      return;
    }
    this._terminal = t;
    let s15 = n.coreService, o2 = n.optionsService, r8 = n, a = r8._renderService, l2 = r8._characterJoinerService, u = r8._charSizeService, c = r8._coreBrowserService, d = r8._decorationService;
    r8._logService;
    let f = r8._themeService;
    this._renderer = this._register(new ui$1(t, l2, u, c, s15, d, o2, f, this._preserveDrawingBuffer)), this._register(ee$1.forward(this._renderer.onContextLoss, this._onContextLoss)), this._register(ee$1.forward(this._renderer.onChangeTextureAtlas, this._onChangeTextureAtlas)), this._register(ee$1.forward(this._renderer.onAddTextureAtlasCanvas, this._onAddTextureAtlasCanvas)), this._register(ee$1.forward(this._renderer.onRemoveTextureAtlasCanvas, this._onRemoveTextureAtlasCanvas)), a.setRenderer(this._renderer), this._register(O(() => {
      if (this._terminal._core._store._isDisposed) return;
      let I2 = this._terminal._core._renderService;
      I2.setRenderer(this._terminal._core._createRenderer()), I2.handleResize(t.cols, t.rows);
    }));
  }
  get textureAtlas() {
    var _a2;
    return (_a2 = this._renderer) == null ? void 0 : _a2.textureAtlas;
  }
  clearTextureAtlas() {
    var _a2;
    (_a2 = this._renderer) == null ? void 0 : _a2.clearTextureAtlas();
  }
};
/**
 * Copyright (c) 2014-2024 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 */
var zs = Object.defineProperty;
var Rl = Object.getOwnPropertyDescriptor;
var Ll = (s15, t) => {
  for (var e in t) zs(s15, e, { get: t[e], enumerable: true });
};
var M2 = (s15, t, e, i8) => {
  for (var r8 = i8 > 1 ? void 0 : i8 ? Rl(t, e) : t, n = s15.length - 1, o2; n >= 0; n--) (o2 = s15[n]) && (r8 = (i8 ? o2(t, e, r8) : o2(r8)) || r8);
  return i8 && r8 && zs(t, e, r8), r8;
}, S = (s15, t) => (e, i8) => t(e, i8, s15);
var Gs = "Terminal input", mi = { get: () => Gs, set: (s15) => Gs = s15 }, $s = "Too much output to announce, navigate to rows manually to read", _i = { get: () => $s, set: (s15) => $s = s15 };
function Al(s15) {
  return s15.replace(/\r?\n/g, "\r");
}
function kl(s15, t) {
  return t ? "\x1B[200~" + s15 + "\x1B[201~" : s15;
}
function Vs(s15, t) {
  s15.clipboardData && s15.clipboardData.setData("text/plain", t.selectionText), s15.preventDefault();
}
function qs(s15, t, e, i8) {
  if (s15.stopPropagation(), s15.clipboardData) {
    let r8 = s15.clipboardData.getData("text/plain");
    Cn(r8, t, e, i8);
  }
}
function Cn(s15, t, e, i8) {
  s15 = Al(s15), s15 = kl(s15, e.decPrivateModes.bracketedPasteMode && i8.rawOptions.ignoreBracketedPasteMode !== true), e.triggerDataEvent(s15, true), t.value = "";
}
function Mn(s15, t, e) {
  let i8 = e.getBoundingClientRect(), r8 = s15.clientX - i8.left - 10, n = s15.clientY - i8.top - 10;
  t.style.width = "20px", t.style.height = "20px", t.style.left = `${r8}px`, t.style.top = `${n}px`, t.style.zIndex = "1000", t.focus();
}
function Pn(s15, t, e, i8, r8) {
  Mn(s15, t, e), r8 && i8.rightClickSelect(s15), t.value = i8.selectionText, t.select();
}
function Ce(s15) {
  return s15 > 65535 ? (s15 -= 65536, String.fromCharCode((s15 >> 10) + 55296) + String.fromCharCode(s15 % 1024 + 56320)) : String.fromCharCode(s15);
}
function It(s15, t = 0, e = s15.length) {
  let i8 = "";
  for (let r8 = t; r8 < e; ++r8) {
    let n = s15[r8];
    n > 65535 ? (n -= 65536, i8 += String.fromCharCode((n >> 10) + 55296) + String.fromCharCode(n % 1024 + 56320)) : i8 += String.fromCharCode(n);
  }
  return i8;
}
var er = class {
  constructor() {
    this._interim = 0;
  }
  clear() {
    this._interim = 0;
  }
  decode(t, e) {
    let i8 = t.length;
    if (!i8) return 0;
    let r8 = 0, n = 0;
    if (this._interim) {
      let o2 = t.charCodeAt(n++);
      56320 <= o2 && o2 <= 57343 ? e[r8++] = (this._interim - 55296) * 1024 + o2 - 56320 + 65536 : (e[r8++] = this._interim, e[r8++] = o2), this._interim = 0;
    }
    for (let o2 = n; o2 < i8; ++o2) {
      let l2 = t.charCodeAt(o2);
      if (55296 <= l2 && l2 <= 56319) {
        if (++o2 >= i8) return this._interim = l2, r8;
        let a = t.charCodeAt(o2);
        56320 <= a && a <= 57343 ? e[r8++] = (l2 - 55296) * 1024 + a - 56320 + 65536 : (e[r8++] = l2, e[r8++] = a);
        continue;
      }
      l2 !== 65279 && (e[r8++] = l2);
    }
    return r8;
  }
}, tr = class {
  constructor() {
    this.interim = new Uint8Array(3);
  }
  clear() {
    this.interim.fill(0);
  }
  decode(t, e) {
    let i8 = t.length;
    if (!i8) return 0;
    let r8 = 0, n, o2, l2, a, u = 0, h2 = 0;
    if (this.interim[0]) {
      let _3 = false, p = this.interim[0];
      p &= (p & 224) === 192 ? 31 : (p & 240) === 224 ? 15 : 7;
      let m2 = 0, f;
      for (; (f = this.interim[++m2] & 63) && m2 < 4; ) p <<= 6, p |= f;
      let A2 = (this.interim[0] & 224) === 192 ? 2 : (this.interim[0] & 240) === 224 ? 3 : 4, R = A2 - m2;
      for (; h2 < R; ) {
        if (h2 >= i8) return 0;
        if (f = t[h2++], (f & 192) !== 128) {
          h2--, _3 = true;
          break;
        } else this.interim[m2++] = f, p <<= 6, p |= f & 63;
      }
      _3 || (A2 === 2 ? p < 128 ? h2-- : e[r8++] = p : A2 === 3 ? p < 2048 || p >= 55296 && p <= 57343 || p === 65279 || (e[r8++] = p) : p < 65536 || p > 1114111 || (e[r8++] = p)), this.interim.fill(0);
    }
    let c = i8 - 4, d = h2;
    for (; d < i8; ) {
      for (; d < c && !((n = t[d]) & 128) && !((o2 = t[d + 1]) & 128) && !((l2 = t[d + 2]) & 128) && !((a = t[d + 3]) & 128); ) e[r8++] = n, e[r8++] = o2, e[r8++] = l2, e[r8++] = a, d += 4;
      if (n = t[d++], n < 128) e[r8++] = n;
      else if ((n & 224) === 192) {
        if (d >= i8) return this.interim[0] = n, r8;
        if (o2 = t[d++], (o2 & 192) !== 128) {
          d--;
          continue;
        }
        if (u = (n & 31) << 6 | o2 & 63, u < 128) {
          d--;
          continue;
        }
        e[r8++] = u;
      } else if ((n & 240) === 224) {
        if (d >= i8) return this.interim[0] = n, r8;
        if (o2 = t[d++], (o2 & 192) !== 128) {
          d--;
          continue;
        }
        if (d >= i8) return this.interim[0] = n, this.interim[1] = o2, r8;
        if (l2 = t[d++], (l2 & 192) !== 128) {
          d--;
          continue;
        }
        if (u = (n & 15) << 12 | (o2 & 63) << 6 | l2 & 63, u < 2048 || u >= 55296 && u <= 57343 || u === 65279) continue;
        e[r8++] = u;
      } else if ((n & 248) === 240) {
        if (d >= i8) return this.interim[0] = n, r8;
        if (o2 = t[d++], (o2 & 192) !== 128) {
          d--;
          continue;
        }
        if (d >= i8) return this.interim[0] = n, this.interim[1] = o2, r8;
        if (l2 = t[d++], (l2 & 192) !== 128) {
          d--;
          continue;
        }
        if (d >= i8) return this.interim[0] = n, this.interim[1] = o2, this.interim[2] = l2, r8;
        if (a = t[d++], (a & 192) !== 128) {
          d--;
          continue;
        }
        if (u = (n & 7) << 18 | (o2 & 63) << 12 | (l2 & 63) << 6 | a & 63, u < 65536 || u > 1114111) continue;
        e[r8++] = u;
      }
    }
    return r8;
  }
};
var ir = "";
var we2 = " ";
var De3 = class s {
  constructor() {
    this.fg = 0;
    this.bg = 0;
    this.extended = new rt();
  }
  static toColorRGB(t) {
    return [t >>> 16 & 255, t >>> 8 & 255, t & 255];
  }
  static fromColorRGB(t) {
    return (t[0] & 255) << 16 | (t[1] & 255) << 8 | t[2] & 255;
  }
  clone() {
    let t = new s();
    return t.fg = this.fg, t.bg = this.bg, t.extended = this.extended.clone(), t;
  }
  isInverse() {
    return this.fg & 67108864;
  }
  isBold() {
    return this.fg & 134217728;
  }
  isUnderline() {
    return this.hasExtendedAttrs() && this.extended.underlineStyle !== 0 ? 1 : this.fg & 268435456;
  }
  isBlink() {
    return this.fg & 536870912;
  }
  isInvisible() {
    return this.fg & 1073741824;
  }
  isItalic() {
    return this.bg & 67108864;
  }
  isDim() {
    return this.bg & 134217728;
  }
  isStrikethrough() {
    return this.fg & 2147483648;
  }
  isProtected() {
    return this.bg & 536870912;
  }
  isOverline() {
    return this.bg & 1073741824;
  }
  getFgColorMode() {
    return this.fg & 50331648;
  }
  getBgColorMode() {
    return this.bg & 50331648;
  }
  isFgRGB() {
    return (this.fg & 50331648) === 50331648;
  }
  isBgRGB() {
    return (this.bg & 50331648) === 50331648;
  }
  isFgPalette() {
    return (this.fg & 50331648) === 16777216 || (this.fg & 50331648) === 33554432;
  }
  isBgPalette() {
    return (this.bg & 50331648) === 16777216 || (this.bg & 50331648) === 33554432;
  }
  isFgDefault() {
    return (this.fg & 50331648) === 0;
  }
  isBgDefault() {
    return (this.bg & 50331648) === 0;
  }
  isAttributeDefault() {
    return this.fg === 0 && this.bg === 0;
  }
  getFgColor() {
    switch (this.fg & 50331648) {
      case 16777216:
      case 33554432:
        return this.fg & 255;
      case 50331648:
        return this.fg & 16777215;
      default:
        return -1;
    }
  }
  getBgColor() {
    switch (this.bg & 50331648) {
      case 16777216:
      case 33554432:
        return this.bg & 255;
      case 50331648:
        return this.bg & 16777215;
      default:
        return -1;
    }
  }
  hasExtendedAttrs() {
    return this.bg & 268435456;
  }
  updateExtended() {
    this.extended.isEmpty() ? this.bg &= -268435457 : this.bg |= 268435456;
  }
  getUnderlineColor() {
    if (this.bg & 268435456 && ~this.extended.underlineColor) switch (this.extended.underlineColor & 50331648) {
      case 16777216:
      case 33554432:
        return this.extended.underlineColor & 255;
      case 50331648:
        return this.extended.underlineColor & 16777215;
      default:
        return this.getFgColor();
    }
    return this.getFgColor();
  }
  getUnderlineColorMode() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? this.extended.underlineColor & 50331648 : this.getFgColorMode();
  }
  isUnderlineColorRGB() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 50331648 : this.isFgRGB();
  }
  isUnderlineColorPalette() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 16777216 || (this.extended.underlineColor & 50331648) === 33554432 : this.isFgPalette();
  }
  isUnderlineColorDefault() {
    return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 0 : this.isFgDefault();
  }
  getUnderlineStyle() {
    return this.fg & 268435456 ? this.bg & 268435456 ? this.extended.underlineStyle : 1 : 0;
  }
  getUnderlineVariantOffset() {
    return this.extended.underlineVariantOffset;
  }
}, rt = class s2 {
  constructor(t = 0, e = 0) {
    this._ext = 0;
    this._urlId = 0;
    this._ext = t, this._urlId = e;
  }
  get ext() {
    return this._urlId ? this._ext & -469762049 | this.underlineStyle << 26 : this._ext;
  }
  set ext(t) {
    this._ext = t;
  }
  get underlineStyle() {
    return this._urlId ? 5 : (this._ext & 469762048) >> 26;
  }
  set underlineStyle(t) {
    this._ext &= -469762049, this._ext |= t << 26 & 469762048;
  }
  get underlineColor() {
    return this._ext & 67108863;
  }
  set underlineColor(t) {
    this._ext &= -67108864, this._ext |= t & 67108863;
  }
  get urlId() {
    return this._urlId;
  }
  set urlId(t) {
    this._urlId = t;
  }
  get underlineVariantOffset() {
    let t = (this._ext & 3758096384) >> 29;
    return t < 0 ? t ^ 4294967288 : t;
  }
  set underlineVariantOffset(t) {
    this._ext &= 536870911, this._ext |= t << 29 & 3758096384;
  }
  clone() {
    return new s2(this._ext, this._urlId);
  }
  isEmpty() {
    return this.underlineStyle === 0 && this._urlId === 0;
  }
};
var q = class s3 extends De3 {
  constructor() {
    super(...arguments);
    this.content = 0;
    this.fg = 0;
    this.bg = 0;
    this.extended = new rt();
    this.combinedData = "";
  }
  static fromCharData(e) {
    let i8 = new s3();
    return i8.setFromCharData(e), i8;
  }
  isCombined() {
    return this.content & 2097152;
  }
  getWidth() {
    return this.content >> 22;
  }
  getChars() {
    return this.content & 2097152 ? this.combinedData : this.content & 2097151 ? Ce(this.content & 2097151) : "";
  }
  getCode() {
    return this.isCombined() ? this.combinedData.charCodeAt(this.combinedData.length - 1) : this.content & 2097151;
  }
  setFromCharData(e) {
    this.fg = e[0], this.bg = 0;
    let i8 = false;
    if (e[1].length > 2) i8 = true;
    else if (e[1].length === 2) {
      let r8 = e[1].charCodeAt(0);
      if (55296 <= r8 && r8 <= 56319) {
        let n = e[1].charCodeAt(1);
        56320 <= n && n <= 57343 ? this.content = (r8 - 55296) * 1024 + n - 56320 + 65536 | e[2] << 22 : i8 = true;
      } else i8 = true;
    } else this.content = e[1].charCodeAt(0) | e[2] << 22;
    i8 && (this.combinedData = e[1], this.content = 2097152 | e[2] << 22);
  }
  getAsCharData() {
    return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
  }
};
var js = "di$target", Hn = "di$dependencies", Fn = /* @__PURE__ */ new Map();
function Xs(s15) {
  return s15[Hn] || [];
}
function ie2(s15) {
  if (Fn.has(s15)) return Fn.get(s15);
  let t = function(e, i8, r8) {
    if (arguments.length !== 3) throw new Error("@IServiceName-decorator can only be used to decorate a parameter");
    Pl(t, e, r8);
  };
  return t._id = s15, Fn.set(s15, t), t;
}
function Pl(s15, t, e) {
  t[js] === t ? t[Hn].push({ id: s15, index: e }) : (t[Hn] = [{ id: s15, index: e }], t[js] = t);
}
var F2 = ie2("BufferService"), rr = ie2("CoreMouseService"), ge = ie2("CoreService"), Zs = ie2("CharsetService"), xt2 = ie2("InstantiationService");
var nr = ie2("LogService"), H2 = ie2("OptionsService"), sr = ie2("OscLinkService"), Js = ie2("UnicodeService"), Be = ie2("DecorationService");
var wt = class {
  constructor(t, e, i8) {
    this._bufferService = t;
    this._optionsService = e;
    this._oscLinkService = i8;
  }
  provideLinks(t, e) {
    var _a2;
    let i8 = this._bufferService.buffer.lines.get(t - 1);
    if (!i8) {
      e(void 0);
      return;
    }
    let r8 = [], n = this._optionsService.rawOptions.linkHandler, o2 = new q(), l2 = i8.getTrimmedLength(), a = -1, u = -1, h2 = false;
    for (let c = 0; c < l2; c++) if (!(u === -1 && !i8.hasContent(c))) {
      if (i8.loadCell(c, o2), o2.hasExtendedAttrs() && o2.extended.urlId) if (u === -1) {
        u = c, a = o2.extended.urlId;
        continue;
      } else h2 = o2.extended.urlId !== a;
      else u !== -1 && (h2 = true);
      if (h2 || u !== -1 && c === l2 - 1) {
        let d = (_a2 = this._oscLinkService.getLinkData(a)) == null ? void 0 : _a2.uri;
        if (d) {
          let _3 = { start: { x: u + 1, y: t }, end: { x: c + (!h2 && c === l2 - 1 ? 1 : 0), y: t } }, p = false;
          if (!(n == null ? void 0 : n.allowNonHttpProtocols)) try {
            let m2 = new URL(d);
            ["http:", "https:"].includes(m2.protocol) || (p = true);
          } catch {
            p = true;
          }
          p || r8.push({ text: d, range: _3, activate: (m2, f) => n ? n.activate(m2, f, _3) : Ol(m2, f), hover: (m2, f) => {
            var _a3;
            return (_a3 = n == null ? void 0 : n.hover) == null ? void 0 : _a3.call(n, m2, f, _3);
          }, leave: (m2, f) => {
            var _a3;
            return (_a3 = n == null ? void 0 : n.leave) == null ? void 0 : _a3.call(n, m2, f, _3);
          } });
        }
        h2 = false, o2.hasExtendedAttrs() && o2.extended.urlId ? (u = c, a = o2.extended.urlId) : (u = -1, a = -1);
      }
    }
    e(r8);
  }
};
wt = M2([S(0, F2), S(1, H2), S(2, sr)], wt);
function Ol(s15, t) {
  if (confirm(`Do you want to navigate to ${t}?

WARNING: This link could potentially be dangerous`)) {
    let i8 = window.open();
    if (i8) {
      try {
        i8.opener = null;
      } catch {
      }
      i8.location.href = t;
    } else console.warn("Opening link blocked as opener could not be cleared");
  }
}
var nt = ie2("CharSizeService"), ae = ie2("CoreBrowserService"), Dt = ie2("MouseService"), ce = ie2("RenderService"), Qs = ie2("SelectionService"), or = ie2("CharacterJoinerService"), Re2 = ie2("ThemeService"), lr = ie2("LinkProviderService");
var Wn = class {
  constructor() {
    this.listeners = [], this.unexpectedErrorHandler = function(t) {
      setTimeout(() => {
        throw t.stack ? ar.isErrorNoTelemetry(t) ? new ar(t.message + `

` + t.stack) : new Error(t.message + `

` + t.stack) : t;
      }, 0);
    };
  }
  addListener(t) {
    return this.listeners.push(t), () => {
      this._removeListener(t);
    };
  }
  emit(t) {
    this.listeners.forEach((e) => {
      e(t);
    });
  }
  _removeListener(t) {
    this.listeners.splice(this.listeners.indexOf(t), 1);
  }
  setUnexpectedErrorHandler(t) {
    this.unexpectedErrorHandler = t;
  }
  getUnexpectedErrorHandler() {
    return this.unexpectedErrorHandler;
  }
  onUnexpectedError(t) {
    this.unexpectedErrorHandler(t), this.emit(t);
  }
  onUnexpectedExternalError(t) {
    this.unexpectedErrorHandler(t);
  }
}, Bl = new Wn();
function Lt(s15) {
  Nl(s15) || Bl.onUnexpectedError(s15);
}
var Un = "Canceled";
function Nl(s15) {
  return s15 instanceof bi ? true : s15 instanceof Error && s15.name === Un && s15.message === Un;
}
var bi = class extends Error {
  constructor() {
    super(Un), this.name = this.message;
  }
};
function eo(s15) {
  return new Error(`Illegal argument: ${s15}`);
}
var ar = class s4 extends Error {
  constructor(t) {
    super(t), this.name = "CodeExpectedError";
  }
  static fromError(t) {
    if (t instanceof s4) return t;
    let e = new s4();
    return e.message = t.message, e.stack = t.stack, e;
  }
  static isErrorNoTelemetry(t) {
    return t.name === "CodeExpectedError";
  }
}, Rt = class s5 extends Error {
  constructor(t) {
    super(t || "An unexpected bug occurred."), Object.setPrototypeOf(this, s5.prototype);
  }
};
function Se(s15, t = 0) {
  return s15[s15.length - (1 + t)];
}
var ro;
((l2) => {
  function s15(a) {
    return a < 0;
  }
  l2.isLessThan = s15;
  function t(a) {
    return a <= 0;
  }
  l2.isLessThanOrEqual = t;
  function e(a) {
    return a > 0;
  }
  l2.isGreaterThan = e;
  function i8(a) {
    return a === 0;
  }
  l2.isNeitherLessOrGreaterThan = i8, l2.greaterThan = 1, l2.lessThan = -1, l2.neitherLessOrGreaterThan = 0;
})(ro || (ro = {}));
function Kn(s15, t) {
  let e = this, i8 = false, r8;
  return function() {
    if (i8) return r8;
    if (i8 = true, t) ;
    else r8 = s15.apply(e, arguments);
    return r8;
  };
}
var zn;
((O2) => {
  function s15(I2) {
    return I2 && typeof I2 == "object" && typeof I2[Symbol.iterator] == "function";
  }
  O2.is = s15;
  let t = Object.freeze([]);
  function e() {
    return t;
  }
  O2.empty = e;
  function* i8(I2) {
    yield I2;
  }
  O2.single = i8;
  function r8(I2) {
    return s15(I2) ? I2 : i8(I2);
  }
  O2.wrap = r8;
  function n(I2) {
    return I2 || t;
  }
  O2.from = n;
  function* o2(I2) {
    for (let k3 = I2.length - 1; k3 >= 0; k3--) yield I2[k3];
  }
  O2.reverse = o2;
  function l2(I2) {
    return !I2 || I2[Symbol.iterator]().next().done === true;
  }
  O2.isEmpty = l2;
  function a(I2) {
    return I2[Symbol.iterator]().next().value;
  }
  O2.first = a;
  function u(I2, k3) {
    let P3 = 0;
    for (let oe of I2) if (k3(oe, P3++)) return true;
    return false;
  }
  O2.some = u;
  function h2(I2, k3) {
    for (let P3 of I2) if (k3(P3)) return P3;
  }
  O2.find = h2;
  function* c(I2, k3) {
    for (let P3 of I2) k3(P3) && (yield P3);
  }
  O2.filter = c;
  function* d(I2, k3) {
    let P3 = 0;
    for (let oe of I2) yield k3(oe, P3++);
  }
  O2.map = d;
  function* _3(I2, k3) {
    let P3 = 0;
    for (let oe of I2) yield* k3(oe, P3++);
  }
  O2.flatMap = _3;
  function* p(...I2) {
    for (let k3 of I2) yield* k3;
  }
  O2.concat = p;
  function m2(I2, k3, P3) {
    let oe = P3;
    for (let Me3 of I2) oe = k3(oe, Me3);
    return oe;
  }
  O2.reduce = m2;
  function* f(I2, k3, P3 = I2.length) {
    for (k3 < 0 && (k3 += I2.length), P3 < 0 ? P3 += I2.length : P3 > I2.length && (P3 = I2.length); k3 < P3; k3++) yield I2[k3];
  }
  O2.slice = f;
  function A2(I2, k3 = Number.POSITIVE_INFINITY) {
    let P3 = [];
    if (k3 === 0) return [P3, I2];
    let oe = I2[Symbol.iterator]();
    for (let Me3 = 0; Me3 < k3; Me3++) {
      let Pe2 = oe.next();
      if (Pe2.done) return [P3, O2.empty()];
      P3.push(Pe2.value);
    }
    return [P3, { [Symbol.iterator]() {
      return oe;
    } }];
  }
  O2.consume = A2;
  async function R(I2) {
    let k3 = [];
    for await (let P3 of I2) k3.push(P3);
    return Promise.resolve(k3);
  }
  O2.asyncToArray = R;
})(zn || (zn = {}));
function fr(s15) {
  return s15;
}
function vi(s15, t) {
}
function Gn(s15) {
  return s15;
}
function Ne2(s15) {
  if (zn.is(s15)) {
    let t = [];
    for (let e of s15) if (e) try {
      e.dispose();
    } catch (i8) {
      t.push(i8);
    }
    if (t.length === 1) throw t[0];
    if (t.length > 1) throw new AggregateError(t, "Encountered errors while disposing of store");
    return Array.isArray(s15) ? [] : s15;
  } else if (s15) return s15.dispose(), s15;
}
function ho(...s15) {
  let t = C3(() => Ne2(s15));
  return t;
}
function C3(s15) {
  let t = fr({ dispose: Kn(() => {
    s15();
  }) });
  return t;
}
var dr = class dr2 {
  constructor() {
    this._toDispose = /* @__PURE__ */ new Set();
    this._isDisposed = false;
  }
  dispose() {
    this._isDisposed || (this._isDisposed = true, this.clear());
  }
  get isDisposed() {
    return this._isDisposed;
  }
  clear() {
    if (this._toDispose.size !== 0) try {
      Ne2(this._toDispose);
    } finally {
      this._toDispose.clear();
    }
  }
  add(t) {
    if (!t) return t;
    if (t === this) throw new Error("Cannot register a disposable on itself!");
    return this._isDisposed ? dr2.DISABLE_DISPOSED_WARNING || console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack) : this._toDispose.add(t), t;
  }
  delete(t) {
    if (t) {
      if (t === this) throw new Error("Cannot dispose a disposable on itself!");
      this._toDispose.delete(t), t.dispose();
    }
  }
  deleteAndLeak(t) {
    t && this._toDispose.has(t) && (this._toDispose.delete(t), vi());
  }
};
dr.DISABLE_DISPOSED_WARNING = false;
var Ee2 = dr, D2 = class {
  constructor() {
    this._store = new Ee2();
    vi(this._store);
  }
  dispose() {
    this._store.dispose();
  }
  _register(t) {
    if (t === this) throw new Error("Cannot register a disposable on itself!");
    return this._store.add(t);
  }
};
D2.None = Object.freeze({ dispose() {
} });
var ye = class {
  constructor() {
    this._isDisposed = false;
  }
  get value() {
    return this._isDisposed ? void 0 : this._value;
  }
  set value(t) {
    var _a2;
    this._isDisposed || t === this._value || ((_a2 = this._value) == null ? void 0 : _a2.dispose(), this._value = t);
  }
  clear() {
    this.value = void 0;
  }
  dispose() {
    var _a2;
    this._isDisposed = true, (_a2 = this._value) == null ? void 0 : _a2.dispose(), this._value = void 0;
  }
  clearAndLeak() {
    let t = this._value;
    return this._value = void 0, t;
  }
};
var fe = typeof window == "object" ? window : globalThis;
var kt = class kt2 {
  constructor(t) {
    this.element = t, this.next = kt2.Undefined, this.prev = kt2.Undefined;
  }
};
kt.Undefined = new kt(void 0);
var G3 = kt, Ct = class {
  constructor() {
    this._first = G3.Undefined;
    this._last = G3.Undefined;
    this._size = 0;
  }
  get size() {
    return this._size;
  }
  isEmpty() {
    return this._first === G3.Undefined;
  }
  clear() {
    let t = this._first;
    for (; t !== G3.Undefined; ) {
      let e = t.next;
      t.prev = G3.Undefined, t.next = G3.Undefined, t = e;
    }
    this._first = G3.Undefined, this._last = G3.Undefined, this._size = 0;
  }
  unshift(t) {
    return this._insert(t, false);
  }
  push(t) {
    return this._insert(t, true);
  }
  _insert(t, e) {
    let i8 = new G3(t);
    if (this._first === G3.Undefined) this._first = i8, this._last = i8;
    else if (e) {
      let n = this._last;
      this._last = i8, i8.prev = n, n.next = i8;
    } else {
      let n = this._first;
      this._first = i8, i8.next = n, n.prev = i8;
    }
    this._size += 1;
    let r8 = false;
    return () => {
      r8 || (r8 = true, this._remove(i8));
    };
  }
  shift() {
    if (this._first !== G3.Undefined) {
      let t = this._first.element;
      return this._remove(this._first), t;
    }
  }
  pop() {
    if (this._last !== G3.Undefined) {
      let t = this._last.element;
      return this._remove(this._last), t;
    }
  }
  _remove(t) {
    if (t.prev !== G3.Undefined && t.next !== G3.Undefined) {
      let e = t.prev;
      e.next = t.next, t.next.prev = e;
    } else t.prev === G3.Undefined && t.next === G3.Undefined ? (this._first = G3.Undefined, this._last = G3.Undefined) : t.next === G3.Undefined ? (this._last = this._last.prev, this._last.next = G3.Undefined) : t.prev === G3.Undefined && (this._first = this._first.next, this._first.prev = G3.Undefined);
    this._size -= 1;
  }
  *[Symbol.iterator]() {
    let t = this._first;
    for (; t !== G3.Undefined; ) yield t.element, t = t.next;
  }
};
var zl = globalThis.performance && typeof globalThis.performance.now == "function", mr = class s6 {
  static create(t) {
    return new s6(t);
  }
  constructor(t) {
    this._now = zl && t === false ? Date.now : globalThis.performance.now.bind(globalThis.performance), this._startTime = this._now(), this._stopTime = -1;
  }
  stop() {
    this._stopTime = this._now();
  }
  reset() {
    this._startTime = this._now(), this._stopTime = -1;
  }
  elapsed() {
    return this._stopTime !== -1 ? this._stopTime - this._startTime : this._now() - this._startTime;
  }
};
var $;
((Qe2) => {
  Qe2.None = () => D2.None;
  function e(y, T) {
    return d(y, () => {
    }, 0, void 0, true, void 0, T);
  }
  Qe2.defer = e;
  function i8(y) {
    return (T, g2 = null, w2) => {
      let E = false, x;
      return x = y((N2) => {
        if (!E) return x ? x.dispose() : E = true, T.call(g2, N2);
      }, null, w2), E && x.dispose(), x;
    };
  }
  Qe2.once = i8;
  function r8(y, T, g2) {
    return h2((w2, E = null, x) => y((N2) => w2.call(E, T(N2)), null, x), g2);
  }
  Qe2.map = r8;
  function n(y, T, g2) {
    return h2((w2, E = null, x) => y((N2) => {
      T(N2), w2.call(E, N2);
    }, null, x), g2);
  }
  Qe2.forEach = n;
  function o2(y, T, g2) {
    return h2((w2, E = null, x) => y((N2) => T(N2) && w2.call(E, N2), null, x), g2);
  }
  Qe2.filter = o2;
  function l2(y) {
    return y;
  }
  Qe2.signal = l2;
  function a(...y) {
    return (T, g2 = null, w2) => {
      let E = ho(...y.map((x) => x((N2) => T.call(g2, N2))));
      return c(E, w2);
    };
  }
  Qe2.any = a;
  function u(y, T, g2, w2) {
    let E = g2;
    return r8(y, (x) => (E = T(E, x), E), w2);
  }
  Qe2.reduce = u;
  function h2(y, T) {
    let g2, w2 = { onWillAddFirstListener() {
      g2 = y(E.fire, E);
    }, onDidRemoveLastListener() {
      g2 == null ? void 0 : g2.dispose();
    } };
    let E = new v2(w2);
    return T == null ? void 0 : T.add(E), E.event;
  }
  function c(y, T) {
    return T instanceof Array ? T.push(y) : T && T.add(y), y;
  }
  function d(y, T, g2 = 100, w2 = false, E = false, x, N2) {
    let Z2, te3, Oe2, ze2 = 0, le2, et2 = { leakWarningThreshold: x, onWillAddFirstListener() {
      Z2 = y((ht) => {
        ze2++, te3 = T(te3, ht), w2 && !Oe2 && (me2.fire(te3), te3 = void 0), le2 = () => {
          let fi2 = te3;
          te3 = void 0, Oe2 = void 0, (!w2 || ze2 > 1) && me2.fire(fi2), ze2 = 0;
        }, typeof g2 == "number" ? (clearTimeout(Oe2), Oe2 = setTimeout(le2, g2)) : Oe2 === void 0 && (Oe2 = 0, queueMicrotask(le2));
      });
    }, onWillRemoveListener() {
      E && ze2 > 0 && (le2 == null ? void 0 : le2());
    }, onDidRemoveLastListener() {
      le2 = void 0, Z2.dispose();
    } };
    let me2 = new v2(et2);
    return N2 == null ? void 0 : N2.add(me2), me2.event;
  }
  Qe2.debounce = d;
  function _3(y, T = 0, g2) {
    return Qe2.debounce(y, (w2, E) => w2 ? (w2.push(E), w2) : [E], T, void 0, true, void 0, g2);
  }
  Qe2.accumulate = _3;
  function p(y, T = (w2, E) => w2 === E, g2) {
    let w2 = true, E;
    return o2(y, (x) => {
      let N2 = w2 || !T(x, E);
      return w2 = false, E = x, N2;
    }, g2);
  }
  Qe2.latch = p;
  function m2(y, T, g2) {
    return [Qe2.filter(y, T, g2), Qe2.filter(y, (w2) => !T(w2), g2)];
  }
  Qe2.split = m2;
  function f(y, T = false, g2 = [], w2) {
    let E = g2.slice(), x = y((te3) => {
      E ? E.push(te3) : Z2.fire(te3);
    });
    w2 && w2.add(x);
    let N2 = () => {
      E == null ? void 0 : E.forEach((te3) => Z2.fire(te3)), E = null;
    }, Z2 = new v2({ onWillAddFirstListener() {
      x || (x = y((te3) => Z2.fire(te3)), w2 && w2.add(x));
    }, onDidAddFirstListener() {
      E && (T ? setTimeout(N2) : N2());
    }, onDidRemoveLastListener() {
      x && x.dispose(), x = null;
    } });
    return w2 && w2.add(Z2), Z2.event;
  }
  Qe2.buffer = f;
  function A2(y, T) {
    return (w2, E, x) => {
      let N2 = T(new O2());
      return y(function(Z2) {
        let te3 = N2.evaluate(Z2);
        te3 !== R && w2.call(E, te3);
      }, void 0, x);
    };
  }
  Qe2.chain = A2;
  let R = Symbol("HaltChainable");
  class O2 {
    constructor() {
      this.steps = [];
    }
    map(T) {
      return this.steps.push(T), this;
    }
    forEach(T) {
      return this.steps.push((g2) => (T(g2), g2)), this;
    }
    filter(T) {
      return this.steps.push((g2) => T(g2) ? g2 : R), this;
    }
    reduce(T, g2) {
      let w2 = g2;
      return this.steps.push((E) => (w2 = T(w2, E), w2)), this;
    }
    latch(T = (g2, w2) => g2 === w2) {
      let g2 = true, w2;
      return this.steps.push((E) => {
        let x = g2 || !T(E, w2);
        return g2 = false, w2 = E, x ? E : R;
      }), this;
    }
    evaluate(T) {
      for (let g2 of this.steps) if (T = g2(T), T === R) break;
      return T;
    }
  }
  function I2(y, T, g2 = (w2) => w2) {
    let w2 = (...Z2) => N2.fire(g2(...Z2)), E = () => y.on(T, w2), x = () => y.removeListener(T, w2), N2 = new v2({ onWillAddFirstListener: E, onDidRemoveLastListener: x });
    return N2.event;
  }
  Qe2.fromNodeEventEmitter = I2;
  function k3(y, T, g2 = (w2) => w2) {
    let w2 = (...Z2) => N2.fire(g2(...Z2)), E = () => y.addEventListener(T, w2), x = () => y.removeEventListener(T, w2), N2 = new v2({ onWillAddFirstListener: E, onDidRemoveLastListener: x });
    return N2.event;
  }
  Qe2.fromDOMEventEmitter = k3;
  function P3(y) {
    return new Promise((T) => i8(y)(T));
  }
  Qe2.toPromise = P3;
  function oe(y) {
    let T = new v2();
    return y.then((g2) => {
      T.fire(g2);
    }, () => {
      T.fire(void 0);
    }).finally(() => {
      T.dispose();
    }), T.event;
  }
  Qe2.fromPromise = oe;
  function Me3(y, T) {
    return y((g2) => T.fire(g2));
  }
  Qe2.forward = Me3;
  function Pe2(y, T, g2) {
    return T(g2), y((w2) => T(w2));
  }
  Qe2.runAndSubscribe = Pe2;
  class Ke2 {
    constructor(T, g2) {
      this._observable = T;
      this._counter = 0;
      this._hasChanged = false;
      let w2 = { onWillAddFirstListener: () => {
        T.addObserver(this);
      }, onDidRemoveLastListener: () => {
        T.removeObserver(this);
      } };
      this.emitter = new v2(w2), g2 && g2.add(this.emitter);
    }
    beginUpdate(T) {
      this._counter++;
    }
    handlePossibleChange(T) {
    }
    handleChange(T, g2) {
      this._hasChanged = true;
    }
    endUpdate(T) {
      this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
    }
  }
  function di(y, T) {
    return new Ke2(y, T).emitter.event;
  }
  Qe2.fromObservable = di;
  function V2(y) {
    return (T, g2, w2) => {
      let E = 0, x = false, N2 = { beginUpdate() {
        E++;
      }, endUpdate() {
        E--, E === 0 && (y.reportChanges(), x && (x = false, T.call(g2)));
      }, handlePossibleChange() {
      }, handleChange() {
        x = true;
      } };
      y.addObserver(N2), y.reportChanges();
      let Z2 = { dispose() {
        y.removeObserver(N2);
      } };
      return w2 instanceof Ee2 ? w2.add(Z2) : Array.isArray(w2) && w2.push(Z2), Z2;
    };
  }
  Qe2.fromObservableLight = V2;
})($ || ($ = {}));
var Mt = class Mt2 {
  constructor(t) {
    this.listenerCount = 0;
    this.invocationCount = 0;
    this.elapsedOverall = 0;
    this.durations = [];
    this.name = `${t}_${Mt2._idPool++}`, Mt2.all.add(this);
  }
  start(t) {
    this._stopWatch = new mr(), this.listenerCount = t;
  }
  stop() {
    if (this._stopWatch) {
      let t = this._stopWatch.elapsed();
      this.durations.push(t), this.elapsedOverall += t, this.invocationCount += 1, this._stopWatch = void 0;
    }
  }
};
Mt.all = /* @__PURE__ */ new Set(), Mt._idPool = 0;
var $n = Mt, po = -1;
var br = class br2 {
  constructor(t, e, i8 = (br2._idPool++).toString(16).padStart(3, "0")) {
    this._errorHandler = t;
    this.threshold = e;
    this.name = i8;
    this._warnCountdown = 0;
  }
  dispose() {
    var _a2;
    (_a2 = this._stacks) == null ? void 0 : _a2.clear();
  }
  check(t, e) {
    let i8 = this.threshold;
    if (i8 <= 0 || e < i8) return;
    this._stacks || (this._stacks = /* @__PURE__ */ new Map());
    let r8 = this._stacks.get(t.value) || 0;
    if (this._stacks.set(t.value, r8 + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
      this._warnCountdown = i8 * 0.5;
      let [n, o2] = this.getMostFrequentStack(), l2 = `[${this.name}] potential listener LEAK detected, having ${e} listeners already. MOST frequent listener (${o2}):`;
      console.warn(l2), console.warn(n);
      let a = new qn(l2, n);
      this._errorHandler(a);
    }
    return () => {
      let n = this._stacks.get(t.value) || 0;
      this._stacks.set(t.value, n - 1);
    };
  }
  getMostFrequentStack() {
    if (!this._stacks) return;
    let t, e = 0;
    for (let [i8, r8] of this._stacks) (!t || e < r8) && (t = [i8, r8], e = r8);
    return t;
  }
};
br._idPool = 1;
var Vn = br, gi2 = class s7 {
  constructor(t) {
    this.value = t;
  }
  static create() {
    let t = new Error();
    return new s7(t.stack ?? "");
  }
  print() {
    console.warn(this.value.split(`
`).slice(2).join(`
`));
  }
}, qn = class extends Error {
  constructor(t, e) {
    super(t), this.name = "ListenerLeakError", this.stack = e;
  }
}, Yn = class extends Error {
  constructor(t, e) {
    super(t), this.name = "ListenerRefusalError", this.stack = e;
  }
}, Vl = 0, Pt = class {
  constructor(t) {
    this.value = t;
    this.id = Vl++;
  }
}, ql = 2, _r;
var v2 = class {
  constructor(t) {
    var _a2, _b2, _c3, _d2;
    this._size = 0;
    this._options = t, this._leakageMon = ((_a2 = this._options) == null ? void 0 : _a2.leakWarningThreshold) ? new Vn((t == null ? void 0 : t.onListenerError) ?? Lt, ((_b2 = this._options) == null ? void 0 : _b2.leakWarningThreshold) ?? po) : void 0, this._perfMon = ((_c3 = this._options) == null ? void 0 : _c3._profName) ? new $n(this._options._profName) : void 0, this._deliveryQueue = (_d2 = this._options) == null ? void 0 : _d2.deliveryQueue;
  }
  dispose() {
    var _a2, _b2, _c3, _d2;
    if (!this._disposed) {
      if (this._disposed = true, ((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) === this && this._deliveryQueue.reset(), this._listeners) {
        this._listeners = void 0, this._size = 0;
      }
      (_c3 = (_b2 = this._options) == null ? void 0 : _b2.onDidRemoveLastListener) == null ? void 0 : _c3.call(_b2), (_d2 = this._leakageMon) == null ? void 0 : _d2.dispose();
    }
  }
  get event() {
    return this._event ?? (this._event = (t, e, i8) => {
      var _a2, _b2, _c3, _d2, _e4;
      if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
        let a = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
        console.warn(a);
        let u = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], h2 = new Yn(`${a}. HINT: Stack shows most frequent listener (${u[1]}-times)`, u[0]);
        return (((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || Lt)(h2), D2.None;
      }
      if (this._disposed) return D2.None;
      e && (t = t.bind(e));
      let r8 = new Pt(t), n;
      this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (r8.stack = gi2.create(), n = this._leakageMon.check(r8.stack, this._size + 1)), this._listeners ? this._listeners instanceof Pt ? (this._deliveryQueue ?? (this._deliveryQueue = new jn()), this._listeners = [this._listeners, r8]) : this._listeners.push(r8) : ((_c3 = (_b2 = this._options) == null ? void 0 : _b2.onWillAddFirstListener) == null ? void 0 : _c3.call(_b2, this), this._listeners = r8, (_e4 = (_d2 = this._options) == null ? void 0 : _d2.onDidAddFirstListener) == null ? void 0 : _e4.call(_d2, this)), this._size++;
      let l2 = C3(() => {
        n == null ? void 0 : n(), this._removeListener(r8);
      });
      if (i8 instanceof Ee2 ? i8.add(l2) : Array.isArray(i8) && i8.push(l2), _r) ;
      return l2;
    }), this._event;
  }
  _removeListener(t) {
    var _a2, _b2, _c3, _d2;
    if ((_b2 = (_a2 = this._options) == null ? void 0 : _a2.onWillRemoveListener) == null ? void 0 : _b2.call(_a2, this), !this._listeners) return;
    if (this._size === 1) {
      this._listeners = void 0, (_d2 = (_c3 = this._options) == null ? void 0 : _c3.onDidRemoveLastListener) == null ? void 0 : _d2.call(_c3, this), this._size = 0;
      return;
    }
    let e = this._listeners, i8 = e.indexOf(t);
    if (i8 === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
    this._size--, e[i8] = void 0;
    let r8 = this._deliveryQueue.current === this;
    if (this._size * ql <= e.length) {
      let n = 0;
      for (let o2 = 0; o2 < e.length; o2++) e[o2] ? e[n++] = e[o2] : r8 && (this._deliveryQueue.end--, n < this._deliveryQueue.i && this._deliveryQueue.i--);
      e.length = n;
    }
  }
  _deliver(t, e) {
    var _a2;
    if (!t) return;
    let i8 = ((_a2 = this._options) == null ? void 0 : _a2.onListenerError) || Lt;
    if (!i8) {
      t.value(e);
      return;
    }
    try {
      t.value(e);
    } catch (r8) {
      i8(r8);
    }
  }
  _deliverQueue(t) {
    let e = t.current._listeners;
    for (; t.i < t.end; ) this._deliver(e[t.i++], t.value);
    t.reset();
  }
  fire(t) {
    var _a2, _b2, _c3, _d2;
    if (((_a2 = this._deliveryQueue) == null ? void 0 : _a2.current) && (this._deliverQueue(this._deliveryQueue), (_b2 = this._perfMon) == null ? void 0 : _b2.stop()), (_c3 = this._perfMon) == null ? void 0 : _c3.start(this._size), this._listeners) if (this._listeners instanceof Pt) this._deliver(this._listeners, t);
    else {
      let e = this._deliveryQueue;
      e.enqueue(this, t, this._listeners.length), this._deliverQueue(e);
    }
    (_d2 = this._perfMon) == null ? void 0 : _d2.stop();
  }
  hasListeners() {
    return this._size > 0;
  }
};
var jn = class {
  constructor() {
    this.i = -1;
    this.end = 0;
  }
  enqueue(t, e, i8) {
    this.i = 0, this.end = i8, this.current = t, this.value = e;
  }
  reset() {
    this.i = this.end, this.current = void 0, this.value = void 0;
  }
};
var gr = class gr2 {
  constructor() {
    this.mapWindowIdToZoomLevel = /* @__PURE__ */ new Map();
    this._onDidChangeZoomLevel = new v2();
    this.onDidChangeZoomLevel = this._onDidChangeZoomLevel.event;
    this.mapWindowIdToZoomFactor = /* @__PURE__ */ new Map();
    this._onDidChangeFullscreen = new v2();
    this.onDidChangeFullscreen = this._onDidChangeFullscreen.event;
    this.mapWindowIdToFullScreen = /* @__PURE__ */ new Map();
  }
  getZoomLevel(t) {
    return this.mapWindowIdToZoomLevel.get(this.getWindowId(t)) ?? 0;
  }
  setZoomLevel(t, e) {
    if (this.getZoomLevel(e) === t) return;
    let i8 = this.getWindowId(e);
    this.mapWindowIdToZoomLevel.set(i8, t), this._onDidChangeZoomLevel.fire(i8);
  }
  getZoomFactor(t) {
    return this.mapWindowIdToZoomFactor.get(this.getWindowId(t)) ?? 1;
  }
  setZoomFactor(t, e) {
    this.mapWindowIdToZoomFactor.set(this.getWindowId(e), t);
  }
  setFullscreen(t, e) {
    if (this.isFullscreen(e) === t) return;
    let i8 = this.getWindowId(e);
    this.mapWindowIdToFullScreen.set(i8, t), this._onDidChangeFullscreen.fire(i8);
  }
  isFullscreen(t) {
    return !!this.mapWindowIdToFullScreen.get(this.getWindowId(t));
  }
  getWindowId(t) {
    return t.vscodeWindowId;
  }
};
gr.INSTANCE = new gr();
var Si = gr;
function Xl(s15, t, e) {
  typeof t == "string" && (t = s15.matchMedia(t)), t.addEventListener("change", e);
}
Si.INSTANCE.onDidChangeZoomLevel;
function mo(s15) {
  return Si.INSTANCE.getZoomFactor(s15);
}
Si.INSTANCE.onDidChangeFullscreen;
var Ot2 = typeof navigator == "object" ? navigator.userAgent : "", Ei = Ot2.indexOf("Firefox") >= 0, Bt2 = Ot2.indexOf("AppleWebKit") >= 0, Ti = Ot2.indexOf("Chrome") >= 0, Sr = !Ti && Ot2.indexOf("Safari") >= 0;
Ot2.indexOf("Electron/") >= 0;
Ot2.indexOf("Android") >= 0;
var vr = false;
if (typeof fe.matchMedia == "function") {
  let s15 = fe.matchMedia("(display-mode: standalone) or (display-mode: window-controls-overlay)"), t = fe.matchMedia("(display-mode: fullscreen)");
  vr = s15.matches, Xl(fe, s15, ({ matches: e }) => {
    vr && t.matches || (vr = e);
  });
}
var Nt = "en", yr = false, xr2 = false, Ii2 = false, vo = false, Tr, Ir = Nt, bo = Nt, ia, $e, Ve = globalThis, xe;
typeof Ve.vscode < "u" && typeof Ve.vscode.process < "u" ? xe = Ve.vscode.process : typeof process < "u" && typeof ((_g = process == null ? void 0 : process.versions) == null ? void 0 : _g.node) == "string" && (xe = process);
var So = typeof ((_h = xe == null ? void 0 : xe.versions) == null ? void 0 : _h.electron) == "string", ra = So && (xe == null ? void 0 : xe.type) === "renderer";
if (typeof xe == "object") {
  yr = xe.platform === "win32", xr2 = xe.platform === "darwin", Ii2 = xe.platform === "linux", Ii2 && !!xe.env.SNAP && !!xe.env.SNAP_REVISION, !!xe.env.CI || !!xe.env.BUILD_ARTIFACTSTAGINGDIRECTORY, Tr = Nt, Ir = Nt;
  let s15 = xe.env.VSCODE_NLS_CONFIG;
  if (s15) try {
    let t = JSON.parse(s15);
    Tr = t.userLocale, bo = t.osLocale, Ir = t.resolvedLanguage || Nt, ia = (_i2 = t.languagePack) == null ? void 0 : _i2.translationsConfigFile;
  } catch {
  }
  vo = true;
} else typeof navigator == "object" && !ra ? ($e = navigator.userAgent, yr = $e.indexOf("Windows") >= 0, xr2 = $e.indexOf("Macintosh") >= 0, ($e.indexOf("Macintosh") >= 0 || $e.indexOf("iPad") >= 0 || $e.indexOf("iPhone") >= 0) && !!navigator.maxTouchPoints && navigator.maxTouchPoints > 0, Ii2 = $e.indexOf("Linux") >= 0, ($e == null ? void 0 : $e.indexOf("Mobi")) >= 0, Ir = globalThis._VSCODE_NLS_LANGUAGE || Nt, Tr = navigator.language.toLowerCase(), bo = Tr) : console.error("Unable to resolve platform.");
var wr = yr, Te = xr2, Zn = Ii2;
var Dr = vo;
var Fe3 = $e, st = Ir, sa;
((i8) => {
  function s15() {
    return st;
  }
  i8.value = s15;
  function t() {
    return st.length === 2 ? st === "en" : st.length >= 3 ? st[0] === "e" && st[1] === "n" && st[2] === "-" : false;
  }
  i8.isDefaultVariant = t;
  function e() {
    return st === "en";
  }
  i8.isDefault = e;
})(sa || (sa = {}));
var oa = typeof Ve.postMessage == "function" && !Ve.importScripts;
(() => {
  if (oa) {
    let s15 = [];
    Ve.addEventListener("message", (e) => {
      if (e.data && e.data.vscodeScheduleAsyncWork) for (let i8 = 0, r8 = s15.length; i8 < r8; i8++) {
        let n = s15[i8];
        if (n.id === e.data.vscodeScheduleAsyncWork) {
          s15.splice(i8, 1), n.callback();
          return;
        }
      }
    });
    let t = 0;
    return (e) => {
      let i8 = ++t;
      s15.push({ id: i8, callback: e }), Ve.postMessage({ vscodeScheduleAsyncWork: i8 }, "*");
    };
  }
  return (s15) => setTimeout(s15);
})();
var la = !!(Fe3 && Fe3.indexOf("Chrome") >= 0);
!!(Fe3 && Fe3.indexOf("Firefox") >= 0);
!!(!la && Fe3 && Fe3.indexOf("Safari") >= 0);
!!(Fe3 && Fe3.indexOf("Edg/") >= 0);
!!(Fe3 && Fe3.indexOf("Android") >= 0);
var ot2 = typeof navigator == "object" ? navigator : {};
({ clipboard: { writeText: Dr || document.queryCommandSupported && document.queryCommandSupported("copy") || !!(ot2 && ot2.clipboard && ot2.clipboard.writeText), readText: Dr || !!(ot2 && ot2.clipboard && ot2.clipboard.readText) } });
var yi = class {
  constructor() {
    this._keyCodeToStr = [], this._strToKeyCode = /* @__PURE__ */ Object.create(null);
  }
  define(t, e) {
    this._keyCodeToStr[t] = e, this._strToKeyCode[e.toLowerCase()] = t;
  }
  keyCodeToStr(t) {
    return this._keyCodeToStr[t];
  }
  strToKeyCode(t) {
    return this._strToKeyCode[t.toLowerCase()] || 0;
  }
}, Jn = new yi(), To = new yi(), Io = new yi(), yo = new Array(230);
var Qn;
((o2) => {
  function s15(l2) {
    return Jn.keyCodeToStr(l2);
  }
  o2.toString = s15;
  function t(l2) {
    return Jn.strToKeyCode(l2);
  }
  o2.fromString = t;
  function e(l2) {
    return To.keyCodeToStr(l2);
  }
  o2.toUserSettingsUS = e;
  function i8(l2) {
    return Io.keyCodeToStr(l2);
  }
  o2.toUserSettingsGeneral = i8;
  function r8(l2) {
    return To.strToKeyCode(l2) || Io.strToKeyCode(l2);
  }
  o2.fromUserSettings = r8;
  function n(l2) {
    if (l2 >= 98 && l2 <= 113) return null;
    switch (l2) {
      case 16:
        return "Up";
      case 18:
        return "Down";
      case 15:
        return "Left";
      case 17:
        return "Right";
    }
    return Jn.keyCodeToStr(l2);
  }
  o2.toElectronAccelerator = n;
})(Qn || (Qn = {}));
var Rr = class s8 {
  constructor(t, e, i8, r8, n) {
    this.ctrlKey = t;
    this.shiftKey = e;
    this.altKey = i8;
    this.metaKey = r8;
    this.keyCode = n;
  }
  equals(t) {
    return t instanceof s8 && this.ctrlKey === t.ctrlKey && this.shiftKey === t.shiftKey && this.altKey === t.altKey && this.metaKey === t.metaKey && this.keyCode === t.keyCode;
  }
  getHashCode() {
    let t = this.ctrlKey ? "1" : "0", e = this.shiftKey ? "1" : "0", i8 = this.altKey ? "1" : "0", r8 = this.metaKey ? "1" : "0";
    return `K${t}${e}${i8}${r8}${this.keyCode}`;
  }
  isModifierKey() {
    return this.keyCode === 0 || this.keyCode === 5 || this.keyCode === 57 || this.keyCode === 6 || this.keyCode === 4;
  }
  toKeybinding() {
    return new es([this]);
  }
  isDuplicateModifierCase() {
    return this.ctrlKey && this.keyCode === 5 || this.shiftKey && this.keyCode === 4 || this.altKey && this.keyCode === 6 || this.metaKey && this.keyCode === 57;
  }
};
var es = class {
  constructor(t) {
    if (t.length === 0) throw eo("chords");
    this.chords = t;
  }
  getHashCode() {
    let t = "";
    for (let e = 0, i8 = this.chords.length; e < i8; e++) e !== 0 && (t += ";"), t += this.chords[e].getHashCode();
    return t;
  }
  equals(t) {
    if (t === null || this.chords.length !== t.chords.length) return false;
    for (let e = 0; e < this.chords.length; e++) if (!this.chords[e].equals(t.chords[e])) return false;
    return true;
  }
};
function ca(s15) {
  if (s15.charCode) {
    let e = String.fromCharCode(s15.charCode).toUpperCase();
    return Qn.fromString(e);
  }
  let t = s15.keyCode;
  if (t === 3) return 7;
  if (Ei) switch (t) {
    case 59:
      return 85;
    case 60:
      if (Zn) return 97;
      break;
    case 61:
      return 86;
    case 107:
      return 109;
    case 109:
      return 111;
    case 173:
      return 88;
    case 224:
      if (Te) return 57;
      break;
  }
  else if (Bt2) {
    if (Te && t === 93) return 57;
    if (!Te && t === 92) return 57;
  }
  return yo[t] || 0;
}
var ua = Te ? 256 : 2048, ha = 512, da = 1024, fa = Te ? 2048 : 256;
var ft = class {
  constructor(t) {
    var _a2;
    this._standardKeyboardEventBrand = true;
    let e = t;
    this.browserEvent = e, this.target = e.target, this.ctrlKey = e.ctrlKey, this.shiftKey = e.shiftKey, this.altKey = e.altKey, this.metaKey = e.metaKey, this.altGraphKey = (_a2 = e.getModifierState) == null ? void 0 : _a2.call(e, "AltGraph"), this.keyCode = ca(e), this.code = e.code, this.ctrlKey = this.ctrlKey || this.keyCode === 5, this.altKey = this.altKey || this.keyCode === 6, this.shiftKey = this.shiftKey || this.keyCode === 4, this.metaKey = this.metaKey || this.keyCode === 57, this._asKeybinding = this._computeKeybinding(), this._asKeyCodeChord = this._computeKeyCodeChord();
  }
  preventDefault() {
    this.browserEvent && this.browserEvent.preventDefault && this.browserEvent.preventDefault();
  }
  stopPropagation() {
    this.browserEvent && this.browserEvent.stopPropagation && this.browserEvent.stopPropagation();
  }
  toKeyCodeChord() {
    return this._asKeyCodeChord;
  }
  equals(t) {
    return this._asKeybinding === t;
  }
  _computeKeybinding() {
    let t = 0;
    this.keyCode !== 5 && this.keyCode !== 4 && this.keyCode !== 6 && this.keyCode !== 57 && (t = this.keyCode);
    let e = 0;
    return this.ctrlKey && (e |= ua), this.altKey && (e |= ha), this.shiftKey && (e |= da), this.metaKey && (e |= fa), e |= t, e;
  }
  _computeKeyCodeChord() {
    let t = 0;
    return this.keyCode !== 5 && this.keyCode !== 4 && this.keyCode !== 6 && this.keyCode !== 57 && (t = this.keyCode), new Rr(this.ctrlKey, this.shiftKey, this.altKey, this.metaKey, t);
  }
};
var wo = /* @__PURE__ */ new WeakMap();
function pa(s15) {
  if (!s15.parent || s15.parent === s15) return null;
  try {
    let t = s15.location, e = s15.parent.location;
    if (t.origin !== "null" && e.origin !== "null" && t.origin !== e.origin) return null;
  } catch {
    return null;
  }
  return s15.parent;
}
var Lr = class {
  static getSameOriginWindowChain(t) {
    let e = wo.get(t);
    if (!e) {
      e = [], wo.set(t, e);
      let i8 = t, r8;
      do
        r8 = pa(i8), r8 ? e.push({ window: new WeakRef(i8), iframeElement: i8.frameElement || null }) : e.push({ window: new WeakRef(i8), iframeElement: null }), i8 = r8;
      while (i8);
    }
    return e.slice(0);
  }
  static getPositionOfChildWindowRelativeToAncestorWindow(t, e) {
    if (!e || t === e) return { top: 0, left: 0 };
    let i8 = 0, r8 = 0, n = this.getSameOriginWindowChain(t);
    for (let o2 of n) {
      let l2 = o2.window.deref();
      if (i8 += (l2 == null ? void 0 : l2.scrollY) ?? 0, r8 += (l2 == null ? void 0 : l2.scrollX) ?? 0, l2 === e || !o2.iframeElement) break;
      let a = o2.iframeElement.getBoundingClientRect();
      i8 += a.top, r8 += a.left;
    }
    return { top: i8, left: r8 };
  }
};
var qe = class {
  constructor(t, e) {
    this.timestamp = Date.now(), this.browserEvent = e, this.leftButton = e.button === 0, this.middleButton = e.button === 1, this.rightButton = e.button === 2, this.buttons = e.buttons, this.target = e.target, this.detail = e.detail || 1, e.type === "dblclick" && (this.detail = 2), this.ctrlKey = e.ctrlKey, this.shiftKey = e.shiftKey, this.altKey = e.altKey, this.metaKey = e.metaKey, typeof e.pageX == "number" ? (this.posx = e.pageX, this.posy = e.pageY) : (this.posx = e.clientX + this.target.ownerDocument.body.scrollLeft + this.target.ownerDocument.documentElement.scrollLeft, this.posy = e.clientY + this.target.ownerDocument.body.scrollTop + this.target.ownerDocument.documentElement.scrollTop);
    let i8 = Lr.getPositionOfChildWindowRelativeToAncestorWindow(t, e.view);
    this.posx -= i8.left, this.posy -= i8.top;
  }
  preventDefault() {
    this.browserEvent.preventDefault();
  }
  stopPropagation() {
    this.browserEvent.stopPropagation();
  }
};
var xi2 = class {
  constructor(t, e = 0, i8 = 0) {
    var _a2;
    this.browserEvent = t || null, this.target = t ? t.target || t.targetNode || t.srcElement : null, this.deltaY = i8, this.deltaX = e;
    let r8 = false;
    if (Ti) {
      let n = navigator.userAgent.match(/Chrome\/(\d+)/);
      r8 = (n ? parseInt(n[1]) : 123) <= 122;
    }
    if (t) {
      let n = t, o2 = t, l2 = ((_a2 = t.view) == null ? void 0 : _a2.devicePixelRatio) || 1;
      if (typeof n.wheelDeltaY < "u") r8 ? this.deltaY = n.wheelDeltaY / (120 * l2) : this.deltaY = n.wheelDeltaY / 120;
      else if (typeof o2.VERTICAL_AXIS < "u" && o2.axis === o2.VERTICAL_AXIS) this.deltaY = -o2.detail / 3;
      else if (t.type === "wheel") {
        let a = t;
        a.deltaMode === a.DOM_DELTA_LINE ? Ei && !Te ? this.deltaY = -t.deltaY / 3 : this.deltaY = -t.deltaY : this.deltaY = -t.deltaY / 40;
      }
      if (typeof n.wheelDeltaX < "u") Sr && wr ? this.deltaX = -(n.wheelDeltaX / 120) : r8 ? this.deltaX = n.wheelDeltaX / (120 * l2) : this.deltaX = n.wheelDeltaX / 120;
      else if (typeof o2.HORIZONTAL_AXIS < "u" && o2.axis === o2.HORIZONTAL_AXIS) this.deltaX = -t.detail / 3;
      else if (t.type === "wheel") {
        let a = t;
        a.deltaMode === a.DOM_DELTA_LINE ? Ei && !Te ? this.deltaX = -t.deltaX / 3 : this.deltaX = -t.deltaX : this.deltaX = -t.deltaX / 40;
      }
      this.deltaY === 0 && this.deltaX === 0 && t.wheelDelta && (r8 ? this.deltaY = t.wheelDelta / (120 * l2) : this.deltaY = t.wheelDelta / 120);
    }
  }
  preventDefault() {
    var _a2;
    (_a2 = this.browserEvent) == null ? void 0 : _a2.preventDefault();
  }
  stopPropagation() {
    var _a2;
    (_a2 = this.browserEvent) == null ? void 0 : _a2.stopPropagation();
  }
};
var Do = Object.freeze(function(s15, t) {
  let e = setTimeout(s15.bind(t), 0);
  return { dispose() {
    clearTimeout(e);
  } };
}), ma;
((i8) => {
  function s15(r8) {
    return r8 === i8.None || r8 === i8.Cancelled || r8 instanceof ts ? true : !r8 || typeof r8 != "object" ? false : typeof r8.isCancellationRequested == "boolean" && typeof r8.onCancellationRequested == "function";
  }
  i8.isCancellationToken = s15, i8.None = Object.freeze({ isCancellationRequested: false, onCancellationRequested: $.None }), i8.Cancelled = Object.freeze({ isCancellationRequested: true, onCancellationRequested: Do });
})(ma || (ma = {}));
var ts = class {
  constructor() {
    this._isCancelled = false;
    this._emitter = null;
  }
  cancel() {
    this._isCancelled || (this._isCancelled = true, this._emitter && (this._emitter.fire(void 0), this.dispose()));
  }
  get isCancellationRequested() {
    return this._isCancelled;
  }
  get onCancellationRequested() {
    return this._isCancelled ? Do : (this._emitter || (this._emitter = new v2()), this._emitter.event);
  }
  dispose() {
    this._emitter && (this._emitter.dispose(), this._emitter = null);
  }
};
var Ye2 = class {
  constructor(t, e) {
    this._isDisposed = false;
    this._token = -1, typeof t == "function" && typeof e == "number" && this.setIfNotSet(t, e);
  }
  dispose() {
    this.cancel(), this._isDisposed = true;
  }
  cancel() {
    this._token !== -1 && (clearTimeout(this._token), this._token = -1);
  }
  cancelAndSet(t, e) {
    if (this._isDisposed) throw new Rt("Calling 'cancelAndSet' on a disposed TimeoutTimer");
    this.cancel(), this._token = setTimeout(() => {
      this._token = -1, t();
    }, e);
  }
  setIfNotSet(t, e) {
    if (this._isDisposed) throw new Rt("Calling 'setIfNotSet' on a disposed TimeoutTimer");
    this._token === -1 && (this._token = setTimeout(() => {
      this._token = -1, t();
    }, e));
  }
}, kr = class {
  constructor() {
    this.disposable = void 0;
    this.isDisposed = false;
  }
  cancel() {
    var _a2;
    (_a2 = this.disposable) == null ? void 0 : _a2.dispose(), this.disposable = void 0;
  }
  cancelAndSet(t, e, i8 = globalThis) {
    if (this.isDisposed) throw new Rt("Calling 'cancelAndSet' on a disposed IntervalTimer");
    this.cancel();
    let r8 = i8.setInterval(() => {
      t();
    }, e);
    this.disposable = C3(() => {
      i8.clearInterval(r8), this.disposable = void 0;
    });
  }
  dispose() {
    this.cancel(), this.isDisposed = true;
  }
};
var va;
((e) => {
  async function s15(i8) {
    let r8, n = await Promise.all(i8.map((o2) => o2.then((l2) => l2, (l2) => {
      r8 || (r8 = l2);
    })));
    if (typeof r8 < "u") throw r8;
    return n;
  }
  e.settled = s15;
  function t(i8) {
    return new Promise(async (r8, n) => {
      try {
        await i8(r8, n);
      } catch (o2) {
        n(o2);
      }
    });
  }
  e.withAsyncBody = t;
})(va || (va = {}));
var _e = class _e2 {
  static fromArray(t) {
    return new _e2((e) => {
      e.emitMany(t);
    });
  }
  static fromPromise(t) {
    return new _e2(async (e) => {
      e.emitMany(await t);
    });
  }
  static fromPromises(t) {
    return new _e2(async (e) => {
      await Promise.all(t.map(async (i8) => e.emitOne(await i8)));
    });
  }
  static merge(t) {
    return new _e2(async (e) => {
      await Promise.all(t.map(async (i8) => {
        for await (let r8 of i8) e.emitOne(r8);
      }));
    });
  }
  constructor(t, e) {
    this._state = 0, this._results = [], this._error = null, this._onReturn = e, this._onStateChanged = new v2(), queueMicrotask(async () => {
      let i8 = { emitOne: (r8) => this.emitOne(r8), emitMany: (r8) => this.emitMany(r8), reject: (r8) => this.reject(r8) };
      try {
        await Promise.resolve(t(i8)), this.resolve();
      } catch (r8) {
        this.reject(r8);
      } finally {
        i8.emitOne = void 0, i8.emitMany = void 0, i8.reject = void 0;
      }
    });
  }
  [Symbol.asyncIterator]() {
    let t = 0;
    return { next: async () => {
      do {
        if (this._state === 2) throw this._error;
        if (t < this._results.length) return { done: false, value: this._results[t++] };
        if (this._state === 1) return { done: true, value: void 0 };
        await $.toPromise(this._onStateChanged.event);
      } while (true);
    }, return: async () => {
      var _a2;
      return (_a2 = this._onReturn) == null ? void 0 : _a2.call(this), { done: true, value: void 0 };
    } };
  }
  static map(t, e) {
    return new _e2(async (i8) => {
      for await (let r8 of t) i8.emitOne(e(r8));
    });
  }
  map(t) {
    return _e2.map(this, t);
  }
  static filter(t, e) {
    return new _e2(async (i8) => {
      for await (let r8 of t) e(r8) && i8.emitOne(r8);
    });
  }
  filter(t) {
    return _e2.filter(this, t);
  }
  static coalesce(t) {
    return _e2.filter(t, (e) => !!e);
  }
  coalesce() {
    return _e2.coalesce(this);
  }
  static async toPromise(t) {
    let e = [];
    for await (let i8 of t) e.push(i8);
    return e;
  }
  toPromise() {
    return _e2.toPromise(this);
  }
  emitOne(t) {
    this._state === 0 && (this._results.push(t), this._onStateChanged.fire());
  }
  emitMany(t) {
    this._state === 0 && (this._results = this._results.concat(t), this._onStateChanged.fire());
  }
  resolve() {
    this._state === 0 && (this._state = 1, this._onStateChanged.fire());
  }
  reject(t) {
    this._state === 0 && (this._state = 2, this._error = t, this._onStateChanged.fire());
  }
};
_e.EMPTY = _e.fromArray([]);
var { getWindow: be3, getWindowId: Oo, onDidRegisterWindow: No } = (function() {
  let s15 = /* @__PURE__ */ new Map();
  let t = { window: fe, disposables: new Ee2() };
  s15.set(fe.vscodeWindowId, t);
  let e = new v2(), i8 = new v2(), r8 = new v2();
  function n(o2, l2) {
    return (typeof o2 == "number" ? s15.get(o2) : void 0) ?? (l2 ? t : void 0);
  }
  return { onDidRegisterWindow: e.event, onWillUnregisterWindow: r8.event, onDidUnregisterWindow: i8.event, registerWindow(o2) {
    if (s15.has(o2.vscodeWindowId)) return D2.None;
    let l2 = new Ee2(), a = { window: o2, disposables: l2.add(new Ee2()) };
    return s15.set(o2.vscodeWindowId, a), l2.add(C3(() => {
      s15.delete(o2.vscodeWindowId), i8.fire(o2);
    })), l2.add(L2(o2, Y.BEFORE_UNLOAD, () => {
      r8.fire(o2);
    })), e.fire(a), l2;
  }, getWindows() {
    return s15.values();
  }, getWindowsCount() {
    return s15.size;
  }, getWindowId(o2) {
    return o2.vscodeWindowId;
  }, hasWindow(o2) {
    return s15.has(o2);
  }, getWindowById: n, getWindow(o2) {
    var _a2;
    let l2 = o2;
    if ((_a2 = l2 == null ? void 0 : l2.ownerDocument) == null ? void 0 : _a2.defaultView) return l2.ownerDocument.defaultView.window;
    let a = o2;
    return (a == null ? void 0 : a.view) ? a.view.window : fe;
  }, getDocument(o2) {
    return be3(o2).document;
  } };
})();
var ss = class {
  constructor(t, e, i8, r8) {
    this._node = t, this._type = e, this._handler = i8, this._options = r8 || false, this._node.addEventListener(this._type, this._handler, this._options);
  }
  dispose() {
    this._handler && (this._node.removeEventListener(this._type, this._handler, this._options), this._node = null, this._handler = null);
  }
};
function L2(s15, t, e, i8) {
  return new ss(s15, t, e, i8);
}
var os = function(t, e, i8, r8) {
  let n = i8;
  return L2(t, e, n, r8);
};
var mt;
var Mr = class extends kr {
  constructor(t) {
    super(), this.defaultTarget = t && be3(t);
  }
  cancelAndSet(t, e, i8) {
    return super.cancelAndSet(t, e, i8 ?? this.defaultTarget);
  }
}, Di = class {
  constructor(t, e = 0) {
    this._runner = t, this.priority = e, this._canceled = false;
  }
  dispose() {
    this._canceled = true;
  }
  execute() {
    if (!this._canceled) try {
      this._runner();
    } catch (t) {
      Lt(t);
    }
  }
  static sort(t, e) {
    return e.priority - t.priority;
  }
};
(function() {
  let s15 = /* @__PURE__ */ new Map(), t = /* @__PURE__ */ new Map(), e = /* @__PURE__ */ new Map(), i8 = /* @__PURE__ */ new Map(), r8 = (n) => {
    e.set(n, false);
    let o2 = s15.get(n) ?? [];
    for (t.set(n, o2), s15.set(n, []), i8.set(n, true); o2.length > 0; ) o2.sort(Di.sort), o2.shift().execute();
    i8.set(n, false);
  };
  mt = (n, o2, l2 = 0) => {
    let a = Oo(n), u = new Di(o2, l2), h2 = s15.get(a);
    return h2 || (h2 = [], s15.set(a, h2)), h2.push(u), e.get(a) || (e.set(a, true), n.requestAnimationFrame(() => r8(a))), u;
  };
})();
function Fo(s15) {
  let t = s15.getBoundingClientRect(), e = be3(s15);
  return { left: t.left + e.scrollX, top: t.top + e.scrollY, width: t.width, height: t.height };
}
var Y = { CLICK: "click", MOUSE_DOWN: "mousedown", MOUSE_OVER: "mouseover", MOUSE_LEAVE: "mouseleave", MOUSE_WHEEL: "wheel", POINTER_UP: "pointerup", POINTER_DOWN: "pointerdown", POINTER_MOVE: "pointermove", KEY_DOWN: "keydown", KEY_UP: "keyup", BEFORE_UNLOAD: "beforeunload", CHANGE: "change", FOCUS: "focus", BLUR: "blur", INPUT: "input" };
var ls = class {
  constructor(t) {
    this.domNode = t;
    this._maxWidth = "";
    this._width = "";
    this._height = "";
    this._top = "";
    this._left = "";
    this._bottom = "";
    this._right = "";
    this._paddingTop = "";
    this._paddingLeft = "";
    this._paddingBottom = "";
    this._paddingRight = "";
    this._fontFamily = "";
    this._fontWeight = "";
    this._fontSize = "";
    this._fontStyle = "";
    this._fontFeatureSettings = "";
    this._fontVariationSettings = "";
    this._textDecoration = "";
    this._lineHeight = "";
    this._letterSpacing = "";
    this._className = "";
    this._display = "";
    this._position = "";
    this._visibility = "";
    this._color = "";
    this._backgroundColor = "";
    this._layerHint = false;
    this._contain = "none";
    this._boxShadow = "";
  }
  setMaxWidth(t) {
    let e = Ie2(t);
    this._maxWidth !== e && (this._maxWidth = e, this.domNode.style.maxWidth = this._maxWidth);
  }
  setWidth(t) {
    let e = Ie2(t);
    this._width !== e && (this._width = e, this.domNode.style.width = this._width);
  }
  setHeight(t) {
    let e = Ie2(t);
    this._height !== e && (this._height = e, this.domNode.style.height = this._height);
  }
  setTop(t) {
    let e = Ie2(t);
    this._top !== e && (this._top = e, this.domNode.style.top = this._top);
  }
  setLeft(t) {
    let e = Ie2(t);
    this._left !== e && (this._left = e, this.domNode.style.left = this._left);
  }
  setBottom(t) {
    let e = Ie2(t);
    this._bottom !== e && (this._bottom = e, this.domNode.style.bottom = this._bottom);
  }
  setRight(t) {
    let e = Ie2(t);
    this._right !== e && (this._right = e, this.domNode.style.right = this._right);
  }
  setPaddingTop(t) {
    let e = Ie2(t);
    this._paddingTop !== e && (this._paddingTop = e, this.domNode.style.paddingTop = this._paddingTop);
  }
  setPaddingLeft(t) {
    let e = Ie2(t);
    this._paddingLeft !== e && (this._paddingLeft = e, this.domNode.style.paddingLeft = this._paddingLeft);
  }
  setPaddingBottom(t) {
    let e = Ie2(t);
    this._paddingBottom !== e && (this._paddingBottom = e, this.domNode.style.paddingBottom = this._paddingBottom);
  }
  setPaddingRight(t) {
    let e = Ie2(t);
    this._paddingRight !== e && (this._paddingRight = e, this.domNode.style.paddingRight = this._paddingRight);
  }
  setFontFamily(t) {
    this._fontFamily !== t && (this._fontFamily = t, this.domNode.style.fontFamily = this._fontFamily);
  }
  setFontWeight(t) {
    this._fontWeight !== t && (this._fontWeight = t, this.domNode.style.fontWeight = this._fontWeight);
  }
  setFontSize(t) {
    let e = Ie2(t);
    this._fontSize !== e && (this._fontSize = e, this.domNode.style.fontSize = this._fontSize);
  }
  setFontStyle(t) {
    this._fontStyle !== t && (this._fontStyle = t, this.domNode.style.fontStyle = this._fontStyle);
  }
  setFontFeatureSettings(t) {
    this._fontFeatureSettings !== t && (this._fontFeatureSettings = t, this.domNode.style.fontFeatureSettings = this._fontFeatureSettings);
  }
  setFontVariationSettings(t) {
    this._fontVariationSettings !== t && (this._fontVariationSettings = t, this.domNode.style.fontVariationSettings = this._fontVariationSettings);
  }
  setTextDecoration(t) {
    this._textDecoration !== t && (this._textDecoration = t, this.domNode.style.textDecoration = this._textDecoration);
  }
  setLineHeight(t) {
    let e = Ie2(t);
    this._lineHeight !== e && (this._lineHeight = e, this.domNode.style.lineHeight = this._lineHeight);
  }
  setLetterSpacing(t) {
    let e = Ie2(t);
    this._letterSpacing !== e && (this._letterSpacing = e, this.domNode.style.letterSpacing = this._letterSpacing);
  }
  setClassName(t) {
    this._className !== t && (this._className = t, this.domNode.className = this._className);
  }
  toggleClassName(t, e) {
    this.domNode.classList.toggle(t, e), this._className = this.domNode.className;
  }
  setDisplay(t) {
    this._display !== t && (this._display = t, this.domNode.style.display = this._display);
  }
  setPosition(t) {
    this._position !== t && (this._position = t, this.domNode.style.position = this._position);
  }
  setVisibility(t) {
    this._visibility !== t && (this._visibility = t, this.domNode.style.visibility = this._visibility);
  }
  setColor(t) {
    this._color !== t && (this._color = t, this.domNode.style.color = this._color);
  }
  setBackgroundColor(t) {
    this._backgroundColor !== t && (this._backgroundColor = t, this.domNode.style.backgroundColor = this._backgroundColor);
  }
  setLayerHinting(t) {
    this._layerHint !== t && (this._layerHint = t, this.domNode.style.transform = this._layerHint ? "translate3d(0px, 0px, 0px)" : "");
  }
  setBoxShadow(t) {
    this._boxShadow !== t && (this._boxShadow = t, this.domNode.style.boxShadow = t);
  }
  setContain(t) {
    this._contain !== t && (this._contain = t, this.domNode.style.contain = this._contain);
  }
  setAttribute(t, e) {
    this.domNode.setAttribute(t, e);
  }
  removeAttribute(t) {
    this.domNode.removeAttribute(t);
  }
  appendChild(t) {
    this.domNode.appendChild(t.domNode);
  }
  removeChild(t) {
    this.domNode.removeChild(t.domNode);
  }
};
function Ie2(s15) {
  return typeof s15 == "number" ? `${s15}px` : s15;
}
function _t(s15) {
  return new ls(s15);
}
var Wt2 = class {
  constructor() {
    this._hooks = new Ee2();
    this._pointerMoveCallback = null;
    this._onStopCallback = null;
  }
  dispose() {
    this.stopMonitoring(false), this._hooks.dispose();
  }
  stopMonitoring(t, e) {
    if (!this.isMonitoring()) return;
    this._hooks.clear(), this._pointerMoveCallback = null;
    let i8 = this._onStopCallback;
    this._onStopCallback = null, t && i8 && i8(e);
  }
  isMonitoring() {
    return !!this._pointerMoveCallback;
  }
  startMonitoring(t, e, i8, r8, n) {
    this.isMonitoring() && this.stopMonitoring(false), this._pointerMoveCallback = r8, this._onStopCallback = n;
    let o2 = t;
    try {
      t.setPointerCapture(e), this._hooks.add(C3(() => {
        try {
          t.releasePointerCapture(e);
        } catch {
        }
      }));
    } catch {
      o2 = be3(t);
    }
    this._hooks.add(L2(o2, Y.POINTER_MOVE, (l2) => {
      if (l2.buttons !== i8) {
        this.stopMonitoring(true);
        return;
      }
      l2.preventDefault(), this._pointerMoveCallback(l2);
    })), this._hooks.add(L2(o2, Y.POINTER_UP, (l2) => this.stopMonitoring(true)));
  }
};
function Wo(s15, t, e) {
  let i8 = null, r8 = null;
  if (typeof e.value == "function" ? (i8 = "value", r8 = e.value, r8.length !== 0 && console.warn("Memoize should only be used in functions with zero parameters")) : typeof e.get == "function" && (i8 = "get", r8 = e.get), !r8) throw new Error("not supported");
  let n = `$memoize$${t}`;
  e[i8] = function(...o2) {
    return this.hasOwnProperty(n) || Object.defineProperty(this, n, { configurable: false, enumerable: false, writable: false, value: r8.apply(this, o2) }), this[n];
  };
}
var He;
((n) => (n.Tap = "-xterm-gesturetap", n.Change = "-xterm-gesturechange", n.Start = "-xterm-gesturestart", n.End = "-xterm-gesturesend", n.Contextmenu = "-xterm-gesturecontextmenu"))(He || (He = {}));
var Q2 = class Q3 extends D2 {
  constructor() {
    super();
    this.dispatched = false;
    this.targets = new Ct();
    this.ignoreTargets = new Ct();
    this.activeTouches = {}, this.handle = null, this._lastSetTapCountTime = 0, this._register($.runAndSubscribe(No, ({ window: e, disposables: i8 }) => {
      i8.add(L2(e.document, "touchstart", (r8) => this.onTouchStart(r8), { passive: false })), i8.add(L2(e.document, "touchend", (r8) => this.onTouchEnd(e, r8))), i8.add(L2(e.document, "touchmove", (r8) => this.onTouchMove(r8), { passive: false }));
    }, { window: fe, disposables: this._store }));
  }
  static addTarget(e) {
    if (!Q3.isTouchDevice()) return D2.None;
    Q3.INSTANCE || (Q3.INSTANCE = Gn(new Q3()));
    let i8 = Q3.INSTANCE.targets.push(e);
    return C3(i8);
  }
  static ignoreTarget(e) {
    if (!Q3.isTouchDevice()) return D2.None;
    Q3.INSTANCE || (Q3.INSTANCE = Gn(new Q3()));
    let i8 = Q3.INSTANCE.ignoreTargets.push(e);
    return C3(i8);
  }
  static isTouchDevice() {
    return "ontouchstart" in fe || navigator.maxTouchPoints > 0;
  }
  dispose() {
    this.handle && (this.handle.dispose(), this.handle = null), super.dispose();
  }
  onTouchStart(e) {
    let i8 = Date.now();
    this.handle && (this.handle.dispose(), this.handle = null);
    for (let r8 = 0, n = e.targetTouches.length; r8 < n; r8++) {
      let o2 = e.targetTouches.item(r8);
      this.activeTouches[o2.identifier] = { id: o2.identifier, initialTarget: o2.target, initialTimeStamp: i8, initialPageX: o2.pageX, initialPageY: o2.pageY, rollingTimestamps: [i8], rollingPageX: [o2.pageX], rollingPageY: [o2.pageY] };
      let l2 = this.newGestureEvent(He.Start, o2.target);
      l2.pageX = o2.pageX, l2.pageY = o2.pageY, this.dispatchEvent(l2);
    }
    this.dispatched && (e.preventDefault(), e.stopPropagation(), this.dispatched = false);
  }
  onTouchEnd(e, i8) {
    let r8 = Date.now(), n = Object.keys(this.activeTouches).length;
    for (let o2 = 0, l2 = i8.changedTouches.length; o2 < l2; o2++) {
      let a = i8.changedTouches.item(o2);
      if (!this.activeTouches.hasOwnProperty(String(a.identifier))) {
        console.warn("move of an UNKNOWN touch", a);
        continue;
      }
      let u = this.activeTouches[a.identifier], h2 = Date.now() - u.initialTimeStamp;
      if (h2 < Q3.HOLD_DELAY && Math.abs(u.initialPageX - Se(u.rollingPageX)) < 30 && Math.abs(u.initialPageY - Se(u.rollingPageY)) < 30) {
        let c = this.newGestureEvent(He.Tap, u.initialTarget);
        c.pageX = Se(u.rollingPageX), c.pageY = Se(u.rollingPageY), this.dispatchEvent(c);
      } else if (h2 >= Q3.HOLD_DELAY && Math.abs(u.initialPageX - Se(u.rollingPageX)) < 30 && Math.abs(u.initialPageY - Se(u.rollingPageY)) < 30) {
        let c = this.newGestureEvent(He.Contextmenu, u.initialTarget);
        c.pageX = Se(u.rollingPageX), c.pageY = Se(u.rollingPageY), this.dispatchEvent(c);
      } else if (n === 1) {
        let c = Se(u.rollingPageX), d = Se(u.rollingPageY), _3 = Se(u.rollingTimestamps) - u.rollingTimestamps[0], p = c - u.rollingPageX[0], m2 = d - u.rollingPageY[0], f = [...this.targets].filter((A2) => u.initialTarget instanceof Node && A2.contains(u.initialTarget));
        this.inertia(e, f, r8, Math.abs(p) / _3, p > 0 ? 1 : -1, c, Math.abs(m2) / _3, m2 > 0 ? 1 : -1, d);
      }
      this.dispatchEvent(this.newGestureEvent(He.End, u.initialTarget)), delete this.activeTouches[a.identifier];
    }
    this.dispatched && (i8.preventDefault(), i8.stopPropagation(), this.dispatched = false);
  }
  newGestureEvent(e, i8) {
    let r8 = document.createEvent("CustomEvent");
    return r8.initEvent(e, false, true), r8.initialTarget = i8, r8.tapCount = 0, r8;
  }
  dispatchEvent(e) {
    if (e.type === He.Tap) {
      let i8 = (/* @__PURE__ */ new Date()).getTime(), r8 = 0;
      i8 - this._lastSetTapCountTime > Q3.CLEAR_TAP_COUNT_TIME ? r8 = 1 : r8 = 2, this._lastSetTapCountTime = i8, e.tapCount = r8;
    } else (e.type === He.Change || e.type === He.Contextmenu) && (this._lastSetTapCountTime = 0);
    if (e.initialTarget instanceof Node) {
      for (let r8 of this.ignoreTargets) if (r8.contains(e.initialTarget)) return;
      let i8 = [];
      for (let r8 of this.targets) if (r8.contains(e.initialTarget)) {
        let n = 0, o2 = e.initialTarget;
        for (; o2 && o2 !== r8; ) n++, o2 = o2.parentElement;
        i8.push([n, r8]);
      }
      i8.sort((r8, n) => r8[0] - n[0]);
      for (let [r8, n] of i8) n.dispatchEvent(e), this.dispatched = true;
    }
  }
  inertia(e, i8, r8, n, o2, l2, a, u, h2) {
    this.handle = mt(e, () => {
      let c = Date.now(), d = c - r8, _3 = 0, p = 0, m2 = true;
      n += Q3.SCROLL_FRICTION * d, a += Q3.SCROLL_FRICTION * d, n > 0 && (m2 = false, _3 = o2 * n * d), a > 0 && (m2 = false, p = u * a * d);
      let f = this.newGestureEvent(He.Change);
      f.translationX = _3, f.translationY = p, i8.forEach((A2) => A2.dispatchEvent(f)), m2 || this.inertia(e, i8, c, n, o2, l2 + _3, a, u, h2 + p);
    });
  }
  onTouchMove(e) {
    let i8 = Date.now();
    for (let r8 = 0, n = e.changedTouches.length; r8 < n; r8++) {
      let o2 = e.changedTouches.item(r8);
      if (!this.activeTouches.hasOwnProperty(String(o2.identifier))) {
        console.warn("end of an UNKNOWN touch", o2);
        continue;
      }
      let l2 = this.activeTouches[o2.identifier], a = this.newGestureEvent(He.Change, l2.initialTarget);
      a.translationX = o2.pageX - Se(l2.rollingPageX), a.translationY = o2.pageY - Se(l2.rollingPageY), a.pageX = o2.pageX, a.pageY = o2.pageY, this.dispatchEvent(a), l2.rollingPageX.length > 3 && (l2.rollingPageX.shift(), l2.rollingPageY.shift(), l2.rollingTimestamps.shift()), l2.rollingPageX.push(o2.pageX), l2.rollingPageY.push(o2.pageY), l2.rollingTimestamps.push(i8);
    }
    this.dispatched && (e.preventDefault(), e.stopPropagation(), this.dispatched = false);
  }
};
Q2.SCROLL_FRICTION = -5e-3, Q2.HOLD_DELAY = 700, Q2.CLEAR_TAP_COUNT_TIME = 400, M2([Wo], Q2, "isTouchDevice", 1);
var Pr = Q2;
var lt = class extends D2 {
  onclick(t, e) {
    this._register(L2(t, Y.CLICK, (i8) => e(new qe(be3(t), i8))));
  }
  onmousedown(t, e) {
    this._register(L2(t, Y.MOUSE_DOWN, (i8) => e(new qe(be3(t), i8))));
  }
  onmouseover(t, e) {
    this._register(L2(t, Y.MOUSE_OVER, (i8) => e(new qe(be3(t), i8))));
  }
  onmouseleave(t, e) {
    this._register(L2(t, Y.MOUSE_LEAVE, (i8) => e(new qe(be3(t), i8))));
  }
  onkeydown(t, e) {
    this._register(L2(t, Y.KEY_DOWN, (i8) => e(new ft(i8))));
  }
  onkeyup(t, e) {
    this._register(L2(t, Y.KEY_UP, (i8) => e(new ft(i8))));
  }
  oninput(t, e) {
    this._register(L2(t, Y.INPUT, e));
  }
  onblur(t, e) {
    this._register(L2(t, Y.BLUR, e));
  }
  onfocus(t, e) {
    this._register(L2(t, Y.FOCUS, e));
  }
  onchange(t, e) {
    this._register(L2(t, Y.CHANGE, e));
  }
  ignoreGesture(t) {
    return Pr.ignoreTarget(t);
  }
};
var Uo = 11, Or = class extends lt {
  constructor(t) {
    super(), this._onActivate = t.onActivate, this.bgDomNode = document.createElement("div"), this.bgDomNode.className = "arrow-background", this.bgDomNode.style.position = "absolute", this.bgDomNode.style.width = t.bgWidth + "px", this.bgDomNode.style.height = t.bgHeight + "px", typeof t.top < "u" && (this.bgDomNode.style.top = "0px"), typeof t.left < "u" && (this.bgDomNode.style.left = "0px"), typeof t.bottom < "u" && (this.bgDomNode.style.bottom = "0px"), typeof t.right < "u" && (this.bgDomNode.style.right = "0px"), this.domNode = document.createElement("div"), this.domNode.className = t.className, this.domNode.style.position = "absolute", this.domNode.style.width = Uo + "px", this.domNode.style.height = Uo + "px", typeof t.top < "u" && (this.domNode.style.top = t.top + "px"), typeof t.left < "u" && (this.domNode.style.left = t.left + "px"), typeof t.bottom < "u" && (this.domNode.style.bottom = t.bottom + "px"), typeof t.right < "u" && (this.domNode.style.right = t.right + "px"), this._pointerMoveMonitor = this._register(new Wt2()), this._register(os(this.bgDomNode, Y.POINTER_DOWN, (e) => this._arrowPointerDown(e))), this._register(os(this.domNode, Y.POINTER_DOWN, (e) => this._arrowPointerDown(e))), this._pointerdownRepeatTimer = this._register(new Mr()), this._pointerdownScheduleRepeatTimer = this._register(new Ye2());
  }
  _arrowPointerDown(t) {
    if (!t.target || !(t.target instanceof Element)) return;
    let e = () => {
      this._pointerdownRepeatTimer.cancelAndSet(() => this._onActivate(), 1e3 / 24, be3(t));
    };
    this._onActivate(), this._pointerdownRepeatTimer.cancel(), this._pointerdownScheduleRepeatTimer.cancelAndSet(e, 200), this._pointerMoveMonitor.startMonitoring(t.target, t.pointerId, t.buttons, (i8) => {
    }, () => {
      this._pointerdownRepeatTimer.cancel(), this._pointerdownScheduleRepeatTimer.cancel();
    }), t.preventDefault();
  }
};
var cs = class s9 {
  constructor(t, e, i8, r8, n, o2, l2) {
    this._forceIntegerValues = t;
    this._scrollStateBrand = void 0;
    this._forceIntegerValues && (e = e | 0, i8 = i8 | 0, r8 = r8 | 0, n = n | 0, o2 = o2 | 0, l2 = l2 | 0), this.rawScrollLeft = r8, this.rawScrollTop = l2, e < 0 && (e = 0), r8 + e > i8 && (r8 = i8 - e), r8 < 0 && (r8 = 0), n < 0 && (n = 0), l2 + n > o2 && (l2 = o2 - n), l2 < 0 && (l2 = 0), this.width = e, this.scrollWidth = i8, this.scrollLeft = r8, this.height = n, this.scrollHeight = o2, this.scrollTop = l2;
  }
  equals(t) {
    return this.rawScrollLeft === t.rawScrollLeft && this.rawScrollTop === t.rawScrollTop && this.width === t.width && this.scrollWidth === t.scrollWidth && this.scrollLeft === t.scrollLeft && this.height === t.height && this.scrollHeight === t.scrollHeight && this.scrollTop === t.scrollTop;
  }
  withScrollDimensions(t, e) {
    return new s9(this._forceIntegerValues, typeof t.width < "u" ? t.width : this.width, typeof t.scrollWidth < "u" ? t.scrollWidth : this.scrollWidth, e ? this.rawScrollLeft : this.scrollLeft, typeof t.height < "u" ? t.height : this.height, typeof t.scrollHeight < "u" ? t.scrollHeight : this.scrollHeight, e ? this.rawScrollTop : this.scrollTop);
  }
  withScrollPosition(t) {
    return new s9(this._forceIntegerValues, this.width, this.scrollWidth, typeof t.scrollLeft < "u" ? t.scrollLeft : this.rawScrollLeft, this.height, this.scrollHeight, typeof t.scrollTop < "u" ? t.scrollTop : this.rawScrollTop);
  }
  createScrollEvent(t, e) {
    let i8 = this.width !== t.width, r8 = this.scrollWidth !== t.scrollWidth, n = this.scrollLeft !== t.scrollLeft, o2 = this.height !== t.height, l2 = this.scrollHeight !== t.scrollHeight, a = this.scrollTop !== t.scrollTop;
    return { inSmoothScrolling: e, oldWidth: t.width, oldScrollWidth: t.scrollWidth, oldScrollLeft: t.scrollLeft, width: this.width, scrollWidth: this.scrollWidth, scrollLeft: this.scrollLeft, oldHeight: t.height, oldScrollHeight: t.scrollHeight, oldScrollTop: t.scrollTop, height: this.height, scrollHeight: this.scrollHeight, scrollTop: this.scrollTop, widthChanged: i8, scrollWidthChanged: r8, scrollLeftChanged: n, heightChanged: o2, scrollHeightChanged: l2, scrollTopChanged: a };
  }
}, Ri = class extends D2 {
  constructor(e) {
    super();
    this._scrollableBrand = void 0;
    this._onScroll = this._register(new v2());
    this.onScroll = this._onScroll.event;
    this._smoothScrollDuration = e.smoothScrollDuration, this._scheduleAtNextAnimationFrame = e.scheduleAtNextAnimationFrame, this._state = new cs(e.forceIntegerValues, 0, 0, 0, 0, 0, 0), this._smoothScrolling = null;
  }
  dispose() {
    this._smoothScrolling && (this._smoothScrolling.dispose(), this._smoothScrolling = null), super.dispose();
  }
  setSmoothScrollDuration(e) {
    this._smoothScrollDuration = e;
  }
  validateScrollPosition(e) {
    return this._state.withScrollPosition(e);
  }
  getScrollDimensions() {
    return this._state;
  }
  setScrollDimensions(e, i8) {
    var _a2;
    let r8 = this._state.withScrollDimensions(e, i8);
    this._setState(r8, !!this._smoothScrolling), (_a2 = this._smoothScrolling) == null ? void 0 : _a2.acceptScrollDimensions(this._state);
  }
  getFutureScrollPosition() {
    return this._smoothScrolling ? this._smoothScrolling.to : this._state;
  }
  getCurrentScrollPosition() {
    return this._state;
  }
  setScrollPositionNow(e) {
    let i8 = this._state.withScrollPosition(e);
    this._smoothScrolling && (this._smoothScrolling.dispose(), this._smoothScrolling = null), this._setState(i8, false);
  }
  setScrollPositionSmooth(e, i8) {
    if (this._smoothScrollDuration === 0) return this.setScrollPositionNow(e);
    if (this._smoothScrolling) {
      e = { scrollLeft: typeof e.scrollLeft > "u" ? this._smoothScrolling.to.scrollLeft : e.scrollLeft, scrollTop: typeof e.scrollTop > "u" ? this._smoothScrolling.to.scrollTop : e.scrollTop };
      let r8 = this._state.withScrollPosition(e);
      if (this._smoothScrolling.to.scrollLeft === r8.scrollLeft && this._smoothScrolling.to.scrollTop === r8.scrollTop) return;
      let n;
      i8 ? n = new Nr(this._smoothScrolling.from, r8, this._smoothScrolling.startTime, this._smoothScrolling.duration) : n = this._smoothScrolling.combine(this._state, r8, this._smoothScrollDuration), this._smoothScrolling.dispose(), this._smoothScrolling = n;
    } else {
      let r8 = this._state.withScrollPosition(e);
      this._smoothScrolling = Nr.start(this._state, r8, this._smoothScrollDuration);
    }
    this._smoothScrolling.animationFrameDisposable = this._scheduleAtNextAnimationFrame(() => {
      this._smoothScrolling && (this._smoothScrolling.animationFrameDisposable = null, this._performSmoothScrolling());
    });
  }
  hasPendingScrollAnimation() {
    return !!this._smoothScrolling;
  }
  _performSmoothScrolling() {
    if (!this._smoothScrolling) return;
    let e = this._smoothScrolling.tick(), i8 = this._state.withScrollPosition(e);
    if (this._setState(i8, true), !!this._smoothScrolling) {
      if (e.isDone) {
        this._smoothScrolling.dispose(), this._smoothScrolling = null;
        return;
      }
      this._smoothScrolling.animationFrameDisposable = this._scheduleAtNextAnimationFrame(() => {
        this._smoothScrolling && (this._smoothScrolling.animationFrameDisposable = null, this._performSmoothScrolling());
      });
    }
  }
  _setState(e, i8) {
    let r8 = this._state;
    r8.equals(e) || (this._state = e, this._onScroll.fire(this._state.createScrollEvent(r8, i8)));
  }
}, Br = class {
  constructor(t, e, i8) {
    this.scrollLeft = t, this.scrollTop = e, this.isDone = i8;
  }
};
function as(s15, t) {
  let e = t - s15;
  return function(i8) {
    return s15 + e * ka(i8);
  };
}
function La(s15, t, e) {
  return function(i8) {
    return i8 < e ? s15(i8 / e) : t((i8 - e) / (1 - e));
  };
}
var Nr = class s10 {
  constructor(t, e, i8, r8) {
    this.from = t, this.to = e, this.duration = r8, this.startTime = i8, this.animationFrameDisposable = null, this._initAnimations();
  }
  _initAnimations() {
    this.scrollLeft = this._initAnimation(this.from.scrollLeft, this.to.scrollLeft, this.to.width), this.scrollTop = this._initAnimation(this.from.scrollTop, this.to.scrollTop, this.to.height);
  }
  _initAnimation(t, e, i8) {
    if (Math.abs(t - e) > 2.5 * i8) {
      let n, o2;
      return t < e ? (n = t + 0.75 * i8, o2 = e - 0.75 * i8) : (n = t - 0.75 * i8, o2 = e + 0.75 * i8), La(as(t, n), as(o2, e), 0.33);
    }
    return as(t, e);
  }
  dispose() {
    this.animationFrameDisposable !== null && (this.animationFrameDisposable.dispose(), this.animationFrameDisposable = null);
  }
  acceptScrollDimensions(t) {
    this.to = t.withScrollPosition(this.to), this._initAnimations();
  }
  tick() {
    return this._tick(Date.now());
  }
  _tick(t) {
    let e = (t - this.startTime) / this.duration;
    if (e < 1) {
      let i8 = this.scrollLeft(e), r8 = this.scrollTop(e);
      return new Br(i8, r8, false);
    }
    return new Br(this.to.scrollLeft, this.to.scrollTop, true);
  }
  combine(t, e, i8) {
    return s10.start(t, e, i8);
  }
  static start(t, e, i8) {
    i8 = i8 + 10;
    let r8 = Date.now() - 10;
    return new s10(t, e, r8, i8);
  }
};
function Aa(s15) {
  return Math.pow(s15, 3);
}
function ka(s15) {
  return 1 - Aa(1 - s15);
}
var Fr = class extends D2 {
  constructor(t, e, i8) {
    super(), this._visibility = t, this._visibleClassName = e, this._invisibleClassName = i8, this._domNode = null, this._isVisible = false, this._isNeeded = false, this._rawShouldBeVisible = false, this._shouldBeVisible = false, this._revealTimer = this._register(new Ye2());
  }
  setVisibility(t) {
    this._visibility !== t && (this._visibility = t, this._updateShouldBeVisible());
  }
  setShouldBeVisible(t) {
    this._rawShouldBeVisible = t, this._updateShouldBeVisible();
  }
  _applyVisibilitySetting() {
    return this._visibility === 2 ? false : this._visibility === 3 ? true : this._rawShouldBeVisible;
  }
  _updateShouldBeVisible() {
    let t = this._applyVisibilitySetting();
    this._shouldBeVisible !== t && (this._shouldBeVisible = t, this.ensureVisibility());
  }
  setIsNeeded(t) {
    this._isNeeded !== t && (this._isNeeded = t, this.ensureVisibility());
  }
  setDomNode(t) {
    this._domNode = t, this._domNode.setClassName(this._invisibleClassName), this.setShouldBeVisible(false);
  }
  ensureVisibility() {
    if (!this._isNeeded) {
      this._hide(false);
      return;
    }
    this._shouldBeVisible ? this._reveal() : this._hide(true);
  }
  _reveal() {
    this._isVisible || (this._isVisible = true, this._revealTimer.setIfNotSet(() => {
      var _a2;
      (_a2 = this._domNode) == null ? void 0 : _a2.setClassName(this._visibleClassName);
    }, 0));
  }
  _hide(t) {
    var _a2;
    this._revealTimer.cancel(), this._isVisible && (this._isVisible = false, (_a2 = this._domNode) == null ? void 0 : _a2.setClassName(this._invisibleClassName + (t ? " fade" : "")));
  }
};
var Ca = 140, Ut = class extends lt {
  constructor(t) {
    super(), this._lazyRender = t.lazyRender, this._host = t.host, this._scrollable = t.scrollable, this._scrollByPage = t.scrollByPage, this._scrollbarState = t.scrollbarState, this._visibilityController = this._register(new Fr(t.visibility, "visible scrollbar " + t.extraScrollbarClassName, "invisible scrollbar " + t.extraScrollbarClassName)), this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._pointerMoveMonitor = this._register(new Wt2()), this._shouldRender = true, this.domNode = _t(document.createElement("div")), this.domNode.setAttribute("role", "presentation"), this.domNode.setAttribute("aria-hidden", "true"), this._visibilityController.setDomNode(this.domNode), this.domNode.setPosition("absolute"), this._register(L2(this.domNode.domNode, Y.POINTER_DOWN, (e) => this._domNodePointerDown(e)));
  }
  _createArrow(t) {
    let e = this._register(new Or(t));
    this.domNode.domNode.appendChild(e.bgDomNode), this.domNode.domNode.appendChild(e.domNode);
  }
  _createSlider(t, e, i8, r8) {
    this.slider = _t(document.createElement("div")), this.slider.setClassName("slider"), this.slider.setPosition("absolute"), this.slider.setTop(t), this.slider.setLeft(e), typeof i8 == "number" && this.slider.setWidth(i8), typeof r8 == "number" && this.slider.setHeight(r8), this.slider.setLayerHinting(true), this.slider.setContain("strict"), this.domNode.domNode.appendChild(this.slider.domNode), this._register(L2(this.slider.domNode, Y.POINTER_DOWN, (n) => {
      n.button === 0 && (n.preventDefault(), this._sliderPointerDown(n));
    })), this.onclick(this.slider.domNode, (n) => {
      n.leftButton && n.stopPropagation();
    });
  }
  _onElementSize(t) {
    return this._scrollbarState.setVisibleSize(t) && (this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._shouldRender = true, this._lazyRender || this.render()), this._shouldRender;
  }
  _onElementScrollSize(t) {
    return this._scrollbarState.setScrollSize(t) && (this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._shouldRender = true, this._lazyRender || this.render()), this._shouldRender;
  }
  _onElementScrollPosition(t) {
    return this._scrollbarState.setScrollPosition(t) && (this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._shouldRender = true, this._lazyRender || this.render()), this._shouldRender;
  }
  beginReveal() {
    this._visibilityController.setShouldBeVisible(true);
  }
  beginHide() {
    this._visibilityController.setShouldBeVisible(false);
  }
  render() {
    this._shouldRender && (this._shouldRender = false, this._renderDomNode(this._scrollbarState.getRectangleLargeSize(), this._scrollbarState.getRectangleSmallSize()), this._updateSlider(this._scrollbarState.getSliderSize(), this._scrollbarState.getArrowSize() + this._scrollbarState.getSliderPosition()));
  }
  _domNodePointerDown(t) {
    t.target === this.domNode.domNode && this._onPointerDown(t);
  }
  delegatePointerDown(t) {
    let e = this.domNode.domNode.getClientRects()[0].top, i8 = e + this._scrollbarState.getSliderPosition(), r8 = e + this._scrollbarState.getSliderPosition() + this._scrollbarState.getSliderSize(), n = this._sliderPointerPosition(t);
    i8 <= n && n <= r8 ? t.button === 0 && (t.preventDefault(), this._sliderPointerDown(t)) : this._onPointerDown(t);
  }
  _onPointerDown(t) {
    let e, i8;
    if (t.target === this.domNode.domNode && typeof t.offsetX == "number" && typeof t.offsetY == "number") e = t.offsetX, i8 = t.offsetY;
    else {
      let n = Fo(this.domNode.domNode);
      e = t.pageX - n.left, i8 = t.pageY - n.top;
    }
    let r8 = this._pointerDownRelativePosition(e, i8);
    this._setDesiredScrollPositionNow(this._scrollByPage ? this._scrollbarState.getDesiredScrollPositionFromOffsetPaged(r8) : this._scrollbarState.getDesiredScrollPositionFromOffset(r8)), t.button === 0 && (t.preventDefault(), this._sliderPointerDown(t));
  }
  _sliderPointerDown(t) {
    if (!t.target || !(t.target instanceof Element)) return;
    let e = this._sliderPointerPosition(t), i8 = this._sliderOrthogonalPointerPosition(t), r8 = this._scrollbarState.clone();
    this.slider.toggleClassName("active", true), this._pointerMoveMonitor.startMonitoring(t.target, t.pointerId, t.buttons, (n) => {
      let o2 = this._sliderOrthogonalPointerPosition(n), l2 = Math.abs(o2 - i8);
      if (wr && l2 > Ca) {
        this._setDesiredScrollPositionNow(r8.getScrollPosition());
        return;
      }
      let u = this._sliderPointerPosition(n) - e;
      this._setDesiredScrollPositionNow(r8.getDesiredScrollPositionFromDelta(u));
    }, () => {
      this.slider.toggleClassName("active", false), this._host.onDragEnd();
    }), this._host.onDragStart();
  }
  _setDesiredScrollPositionNow(t) {
    let e = {};
    this.writeScrollPosition(e, t), this._scrollable.setScrollPositionNow(e);
  }
  updateScrollbarSize(t) {
    this._updateScrollbarSize(t), this._scrollbarState.setScrollbarSize(t), this._shouldRender = true, this._lazyRender || this.render();
  }
  isNeeded() {
    return this._scrollbarState.isNeeded();
  }
};
var Kt2 = class s11 {
  constructor(t, e, i8, r8, n, o2) {
    this._scrollbarSize = Math.round(e), this._oppositeScrollbarSize = Math.round(i8), this._arrowSize = Math.round(t), this._visibleSize = r8, this._scrollSize = n, this._scrollPosition = o2, this._computedAvailableSize = 0, this._computedIsNeeded = false, this._computedSliderSize = 0, this._computedSliderRatio = 0, this._computedSliderPosition = 0, this._refreshComputedValues();
  }
  clone() {
    return new s11(this._arrowSize, this._scrollbarSize, this._oppositeScrollbarSize, this._visibleSize, this._scrollSize, this._scrollPosition);
  }
  setVisibleSize(t) {
    let e = Math.round(t);
    return this._visibleSize !== e ? (this._visibleSize = e, this._refreshComputedValues(), true) : false;
  }
  setScrollSize(t) {
    let e = Math.round(t);
    return this._scrollSize !== e ? (this._scrollSize = e, this._refreshComputedValues(), true) : false;
  }
  setScrollPosition(t) {
    let e = Math.round(t);
    return this._scrollPosition !== e ? (this._scrollPosition = e, this._refreshComputedValues(), true) : false;
  }
  setScrollbarSize(t) {
    this._scrollbarSize = Math.round(t);
  }
  setOppositeScrollbarSize(t) {
    this._oppositeScrollbarSize = Math.round(t);
  }
  static _computeValues(t, e, i8, r8, n) {
    let o2 = Math.max(0, i8 - t), l2 = Math.max(0, o2 - 2 * e), a = r8 > 0 && r8 > i8;
    if (!a) return { computedAvailableSize: Math.round(o2), computedIsNeeded: a, computedSliderSize: Math.round(l2), computedSliderRatio: 0, computedSliderPosition: 0 };
    let u = Math.round(Math.max(20, Math.floor(i8 * l2 / r8))), h2 = (l2 - u) / (r8 - i8), c = n * h2;
    return { computedAvailableSize: Math.round(o2), computedIsNeeded: a, computedSliderSize: Math.round(u), computedSliderRatio: h2, computedSliderPosition: Math.round(c) };
  }
  _refreshComputedValues() {
    let t = s11._computeValues(this._oppositeScrollbarSize, this._arrowSize, this._visibleSize, this._scrollSize, this._scrollPosition);
    this._computedAvailableSize = t.computedAvailableSize, this._computedIsNeeded = t.computedIsNeeded, this._computedSliderSize = t.computedSliderSize, this._computedSliderRatio = t.computedSliderRatio, this._computedSliderPosition = t.computedSliderPosition;
  }
  getArrowSize() {
    return this._arrowSize;
  }
  getScrollPosition() {
    return this._scrollPosition;
  }
  getRectangleLargeSize() {
    return this._computedAvailableSize;
  }
  getRectangleSmallSize() {
    return this._scrollbarSize;
  }
  isNeeded() {
    return this._computedIsNeeded;
  }
  getSliderSize() {
    return this._computedSliderSize;
  }
  getSliderPosition() {
    return this._computedSliderPosition;
  }
  getDesiredScrollPositionFromOffset(t) {
    if (!this._computedIsNeeded) return 0;
    let e = t - this._arrowSize - this._computedSliderSize / 2;
    return Math.round(e / this._computedSliderRatio);
  }
  getDesiredScrollPositionFromOffsetPaged(t) {
    if (!this._computedIsNeeded) return 0;
    let e = t - this._arrowSize, i8 = this._scrollPosition;
    return e < this._computedSliderPosition ? i8 -= this._visibleSize : i8 += this._visibleSize, i8;
  }
  getDesiredScrollPositionFromDelta(t) {
    if (!this._computedIsNeeded) return 0;
    let e = this._computedSliderPosition + t;
    return Math.round(e / this._computedSliderRatio);
  }
};
var Wr = class extends Ut {
  constructor(t, e, i8) {
    let r8 = t.getScrollDimensions(), n = t.getCurrentScrollPosition();
    if (super({ lazyRender: e.lazyRender, host: i8, scrollbarState: new Kt2(e.horizontalHasArrows ? e.arrowSize : 0, e.horizontal === 2 ? 0 : e.horizontalScrollbarSize, e.vertical === 2 ? 0 : e.verticalScrollbarSize, r8.width, r8.scrollWidth, n.scrollLeft), visibility: e.horizontal, extraScrollbarClassName: "horizontal", scrollable: t, scrollByPage: e.scrollByPage }), e.horizontalHasArrows) throw new Error("horizontalHasArrows is not supported in xterm.js");
    this._createSlider(Math.floor((e.horizontalScrollbarSize - e.horizontalSliderSize) / 2), 0, void 0, e.horizontalSliderSize);
  }
  _updateSlider(t, e) {
    this.slider.setWidth(t), this.slider.setLeft(e);
  }
  _renderDomNode(t, e) {
    this.domNode.setWidth(t), this.domNode.setHeight(e), this.domNode.setLeft(0), this.domNode.setBottom(0);
  }
  onDidScroll(t) {
    return this._shouldRender = this._onElementScrollSize(t.scrollWidth) || this._shouldRender, this._shouldRender = this._onElementScrollPosition(t.scrollLeft) || this._shouldRender, this._shouldRender = this._onElementSize(t.width) || this._shouldRender, this._shouldRender;
  }
  _pointerDownRelativePosition(t, e) {
    return t;
  }
  _sliderPointerPosition(t) {
    return t.pageX;
  }
  _sliderOrthogonalPointerPosition(t) {
    return t.pageY;
  }
  _updateScrollbarSize(t) {
    this.slider.setHeight(t);
  }
  writeScrollPosition(t, e) {
    t.scrollLeft = e;
  }
  updateOptions(t) {
    this.updateScrollbarSize(t.horizontal === 2 ? 0 : t.horizontalScrollbarSize), this._scrollbarState.setOppositeScrollbarSize(t.vertical === 2 ? 0 : t.verticalScrollbarSize), this._visibilityController.setVisibility(t.horizontal), this._scrollByPage = t.scrollByPage;
  }
};
var Ur = class extends Ut {
  constructor(t, e, i8) {
    let r8 = t.getScrollDimensions(), n = t.getCurrentScrollPosition();
    if (super({ lazyRender: e.lazyRender, host: i8, scrollbarState: new Kt2(e.verticalHasArrows ? e.arrowSize : 0, e.vertical === 2 ? 0 : e.verticalScrollbarSize, 0, r8.height, r8.scrollHeight, n.scrollTop), visibility: e.vertical, extraScrollbarClassName: "vertical", scrollable: t, scrollByPage: e.scrollByPage }), e.verticalHasArrows) throw new Error("horizontalHasArrows is not supported in xterm.js");
    this._createSlider(0, Math.floor((e.verticalScrollbarSize - e.verticalSliderSize) / 2), e.verticalSliderSize, void 0);
  }
  _updateSlider(t, e) {
    this.slider.setHeight(t), this.slider.setTop(e);
  }
  _renderDomNode(t, e) {
    this.domNode.setWidth(e), this.domNode.setHeight(t), this.domNode.setRight(0), this.domNode.setTop(0);
  }
  onDidScroll(t) {
    return this._shouldRender = this._onElementScrollSize(t.scrollHeight) || this._shouldRender, this._shouldRender = this._onElementScrollPosition(t.scrollTop) || this._shouldRender, this._shouldRender = this._onElementSize(t.height) || this._shouldRender, this._shouldRender;
  }
  _pointerDownRelativePosition(t, e) {
    return e;
  }
  _sliderPointerPosition(t) {
    return t.pageY;
  }
  _sliderOrthogonalPointerPosition(t) {
    return t.pageX;
  }
  _updateScrollbarSize(t) {
    this.slider.setWidth(t);
  }
  writeScrollPosition(t, e) {
    t.scrollTop = e;
  }
  updateOptions(t) {
    this.updateScrollbarSize(t.vertical === 2 ? 0 : t.verticalScrollbarSize), this._scrollbarState.setOppositeScrollbarSize(0), this._visibilityController.setVisibility(t.vertical), this._scrollByPage = t.scrollByPage;
  }
};
var Ma = 500, Ko = 50, us = class {
  constructor(t, e, i8) {
    this.timestamp = t, this.deltaX = e, this.deltaY = i8, this.score = 0;
  }
}, zr = class zr2 {
  constructor() {
    this._capacity = 5, this._memory = [], this._front = -1, this._rear = -1;
  }
  isPhysicalMouseWheel() {
    if (this._front === -1 && this._rear === -1) return false;
    let t = 1, e = 0, i8 = 1, r8 = this._rear;
    do {
      let n = r8 === this._front ? t : Math.pow(2, -i8);
      if (t -= n, e += this._memory[r8].score * n, r8 === this._front) break;
      r8 = (this._capacity + r8 - 1) % this._capacity, i8++;
    } while (true);
    return e <= 0.5;
  }
  acceptStandardWheelEvent(t) {
    if (Ti) {
      let e = be3(t.browserEvent), i8 = mo(e);
      this.accept(Date.now(), t.deltaX * i8, t.deltaY * i8);
    } else this.accept(Date.now(), t.deltaX, t.deltaY);
  }
  accept(t, e, i8) {
    let r8 = null, n = new us(t, e, i8);
    this._front === -1 && this._rear === -1 ? (this._memory[0] = n, this._front = 0, this._rear = 0) : (r8 = this._memory[this._rear], this._rear = (this._rear + 1) % this._capacity, this._rear === this._front && (this._front = (this._front + 1) % this._capacity), this._memory[this._rear] = n), n.score = this._computeScore(n, r8);
  }
  _computeScore(t, e) {
    if (Math.abs(t.deltaX) > 0 && Math.abs(t.deltaY) > 0) return 1;
    let i8 = 0.5;
    if ((!this._isAlmostInt(t.deltaX) || !this._isAlmostInt(t.deltaY)) && (i8 += 0.25), e) {
      let r8 = Math.abs(t.deltaX), n = Math.abs(t.deltaY), o2 = Math.abs(e.deltaX), l2 = Math.abs(e.deltaY), a = Math.max(Math.min(r8, o2), 1), u = Math.max(Math.min(n, l2), 1), h2 = Math.max(r8, o2), c = Math.max(n, l2);
      h2 % a === 0 && c % u === 0 && (i8 -= 0.5);
    }
    return Math.min(Math.max(i8, 0), 1);
  }
  _isAlmostInt(t) {
    return Math.abs(Math.round(t) - t) < 0.01;
  }
};
zr.INSTANCE = new zr();
var hs = zr, ds = class extends lt {
  constructor(e, i8, r8) {
    super();
    this._onScroll = this._register(new v2());
    this.onScroll = this._onScroll.event;
    this._onWillScroll = this._register(new v2());
    this.onWillScroll = this._onWillScroll.event;
    this._options = Pa(i8), this._scrollable = r8, this._register(this._scrollable.onScroll((o2) => {
      this._onWillScroll.fire(o2), this._onDidScroll(o2), this._onScroll.fire(o2);
    }));
    let n = { onMouseWheel: (o2) => this._onMouseWheel(o2), onDragStart: () => this._onDragStart(), onDragEnd: () => this._onDragEnd() };
    this._verticalScrollbar = this._register(new Ur(this._scrollable, this._options, n)), this._horizontalScrollbar = this._register(new Wr(this._scrollable, this._options, n)), this._domNode = document.createElement("div"), this._domNode.className = "xterm-scrollable-element " + this._options.className, this._domNode.setAttribute("role", "presentation"), this._domNode.style.position = "relative", this._domNode.appendChild(e), this._domNode.appendChild(this._horizontalScrollbar.domNode.domNode), this._domNode.appendChild(this._verticalScrollbar.domNode.domNode), this._options.useShadows ? (this._leftShadowDomNode = _t(document.createElement("div")), this._leftShadowDomNode.setClassName("shadow"), this._domNode.appendChild(this._leftShadowDomNode.domNode), this._topShadowDomNode = _t(document.createElement("div")), this._topShadowDomNode.setClassName("shadow"), this._domNode.appendChild(this._topShadowDomNode.domNode), this._topLeftShadowDomNode = _t(document.createElement("div")), this._topLeftShadowDomNode.setClassName("shadow"), this._domNode.appendChild(this._topLeftShadowDomNode.domNode)) : (this._leftShadowDomNode = null, this._topShadowDomNode = null, this._topLeftShadowDomNode = null), this._listenOnDomNode = this._options.listenOnDomNode || this._domNode, this._mouseWheelToDispose = [], this._setListeningToMouseWheel(this._options.handleMouseWheel), this.onmouseover(this._listenOnDomNode, (o2) => this._onMouseOver(o2)), this.onmouseleave(this._listenOnDomNode, (o2) => this._onMouseLeave(o2)), this._hideTimeout = this._register(new Ye2()), this._isDragging = false, this._mouseIsOver = false, this._shouldRender = true, this._revealOnScroll = true;
  }
  get options() {
    return this._options;
  }
  dispose() {
    this._mouseWheelToDispose = Ne2(this._mouseWheelToDispose), super.dispose();
  }
  getDomNode() {
    return this._domNode;
  }
  getOverviewRulerLayoutInfo() {
    return { parent: this._domNode, insertBefore: this._verticalScrollbar.domNode.domNode };
  }
  delegateVerticalScrollbarPointerDown(e) {
    this._verticalScrollbar.delegatePointerDown(e);
  }
  getScrollDimensions() {
    return this._scrollable.getScrollDimensions();
  }
  setScrollDimensions(e) {
    this._scrollable.setScrollDimensions(e, false);
  }
  updateClassName(e) {
    this._options.className = e, Te && (this._options.className += " mac"), this._domNode.className = "xterm-scrollable-element " + this._options.className;
  }
  updateOptions(e) {
    typeof e.handleMouseWheel < "u" && (this._options.handleMouseWheel = e.handleMouseWheel, this._setListeningToMouseWheel(this._options.handleMouseWheel)), typeof e.mouseWheelScrollSensitivity < "u" && (this._options.mouseWheelScrollSensitivity = e.mouseWheelScrollSensitivity), typeof e.fastScrollSensitivity < "u" && (this._options.fastScrollSensitivity = e.fastScrollSensitivity), typeof e.scrollPredominantAxis < "u" && (this._options.scrollPredominantAxis = e.scrollPredominantAxis), typeof e.horizontal < "u" && (this._options.horizontal = e.horizontal), typeof e.vertical < "u" && (this._options.vertical = e.vertical), typeof e.horizontalScrollbarSize < "u" && (this._options.horizontalScrollbarSize = e.horizontalScrollbarSize), typeof e.verticalScrollbarSize < "u" && (this._options.verticalScrollbarSize = e.verticalScrollbarSize), typeof e.scrollByPage < "u" && (this._options.scrollByPage = e.scrollByPage), this._horizontalScrollbar.updateOptions(this._options), this._verticalScrollbar.updateOptions(this._options), this._options.lazyRender || this._render();
  }
  setRevealOnScroll(e) {
    this._revealOnScroll = e;
  }
  delegateScrollFromMouseWheelEvent(e) {
    this._onMouseWheel(new xi2(e));
  }
  _setListeningToMouseWheel(e) {
    if (this._mouseWheelToDispose.length > 0 !== e && (this._mouseWheelToDispose = Ne2(this._mouseWheelToDispose), e)) {
      let r8 = (n) => {
        this._onMouseWheel(new xi2(n));
      };
      this._mouseWheelToDispose.push(L2(this._listenOnDomNode, Y.MOUSE_WHEEL, r8, { passive: false }));
    }
  }
  _onMouseWheel(e) {
    var _a2;
    if ((_a2 = e.browserEvent) == null ? void 0 : _a2.defaultPrevented) return;
    let i8 = hs.INSTANCE;
    i8.acceptStandardWheelEvent(e);
    let r8 = false;
    if (e.deltaY || e.deltaX) {
      let o2 = e.deltaY * this._options.mouseWheelScrollSensitivity, l2 = e.deltaX * this._options.mouseWheelScrollSensitivity;
      this._options.scrollPredominantAxis && (this._options.scrollYToX && l2 + o2 === 0 ? l2 = o2 = 0 : Math.abs(o2) >= Math.abs(l2) ? l2 = 0 : o2 = 0), this._options.flipAxes && ([o2, l2] = [l2, o2]);
      let a = !Te && e.browserEvent && e.browserEvent.shiftKey;
      (this._options.scrollYToX || a) && !l2 && (l2 = o2, o2 = 0), e.browserEvent && e.browserEvent.altKey && (l2 = l2 * this._options.fastScrollSensitivity, o2 = o2 * this._options.fastScrollSensitivity);
      let u = this._scrollable.getFutureScrollPosition(), h2 = {};
      if (o2) {
        let c = Ko * o2, d = u.scrollTop - (c < 0 ? Math.floor(c) : Math.ceil(c));
        this._verticalScrollbar.writeScrollPosition(h2, d);
      }
      if (l2) {
        let c = Ko * l2, d = u.scrollLeft - (c < 0 ? Math.floor(c) : Math.ceil(c));
        this._horizontalScrollbar.writeScrollPosition(h2, d);
      }
      h2 = this._scrollable.validateScrollPosition(h2), (u.scrollLeft !== h2.scrollLeft || u.scrollTop !== h2.scrollTop) && (this._options.mouseWheelSmoothScroll && i8.isPhysicalMouseWheel() ? this._scrollable.setScrollPositionSmooth(h2) : this._scrollable.setScrollPositionNow(h2), r8 = true);
    }
    let n = r8;
    !n && this._options.alwaysConsumeMouseWheel && (n = true), !n && this._options.consumeMouseWheelIfScrollbarIsNeeded && (this._verticalScrollbar.isNeeded() || this._horizontalScrollbar.isNeeded()) && (n = true), n && (e.preventDefault(), e.stopPropagation());
  }
  _onDidScroll(e) {
    this._shouldRender = this._horizontalScrollbar.onDidScroll(e) || this._shouldRender, this._shouldRender = this._verticalScrollbar.onDidScroll(e) || this._shouldRender, this._options.useShadows && (this._shouldRender = true), this._revealOnScroll && this._reveal(), this._options.lazyRender || this._render();
  }
  renderNow() {
    if (!this._options.lazyRender) throw new Error("Please use `lazyRender` together with `renderNow`!");
    this._render();
  }
  _render() {
    if (this._shouldRender && (this._shouldRender = false, this._horizontalScrollbar.render(), this._verticalScrollbar.render(), this._options.useShadows)) {
      let e = this._scrollable.getCurrentScrollPosition(), i8 = e.scrollTop > 0, r8 = e.scrollLeft > 0, n = r8 ? " left" : "", o2 = i8 ? " top" : "", l2 = r8 || i8 ? " top-left-corner" : "";
      this._leftShadowDomNode.setClassName(`shadow${n}`), this._topShadowDomNode.setClassName(`shadow${o2}`), this._topLeftShadowDomNode.setClassName(`shadow${l2}${o2}${n}`);
    }
  }
  _onDragStart() {
    this._isDragging = true, this._reveal();
  }
  _onDragEnd() {
    this._isDragging = false, this._hide();
  }
  _onMouseLeave(e) {
    this._mouseIsOver = false, this._hide();
  }
  _onMouseOver(e) {
    this._mouseIsOver = true, this._reveal();
  }
  _reveal() {
    this._verticalScrollbar.beginReveal(), this._horizontalScrollbar.beginReveal(), this._scheduleHide();
  }
  _hide() {
    !this._mouseIsOver && !this._isDragging && (this._verticalScrollbar.beginHide(), this._horizontalScrollbar.beginHide());
  }
  _scheduleHide() {
    !this._mouseIsOver && !this._isDragging && this._hideTimeout.cancelAndSet(() => this._hide(), Ma);
  }
};
var Kr = class extends ds {
  constructor(t, e, i8) {
    super(t, e, i8);
  }
  setScrollPosition(t) {
    t.reuseAnimation ? this._scrollable.setScrollPositionSmooth(t, t.reuseAnimation) : this._scrollable.setScrollPositionNow(t);
  }
  getScrollPosition() {
    return this._scrollable.getCurrentScrollPosition();
  }
};
function Pa(s15) {
  let t = { lazyRender: typeof s15.lazyRender < "u" ? s15.lazyRender : false, className: typeof s15.className < "u" ? s15.className : "", useShadows: typeof s15.useShadows < "u" ? s15.useShadows : true, handleMouseWheel: typeof s15.handleMouseWheel < "u" ? s15.handleMouseWheel : true, flipAxes: typeof s15.flipAxes < "u" ? s15.flipAxes : false, consumeMouseWheelIfScrollbarIsNeeded: typeof s15.consumeMouseWheelIfScrollbarIsNeeded < "u" ? s15.consumeMouseWheelIfScrollbarIsNeeded : false, alwaysConsumeMouseWheel: typeof s15.alwaysConsumeMouseWheel < "u" ? s15.alwaysConsumeMouseWheel : false, scrollYToX: typeof s15.scrollYToX < "u" ? s15.scrollYToX : false, mouseWheelScrollSensitivity: typeof s15.mouseWheelScrollSensitivity < "u" ? s15.mouseWheelScrollSensitivity : 1, fastScrollSensitivity: typeof s15.fastScrollSensitivity < "u" ? s15.fastScrollSensitivity : 5, scrollPredominantAxis: typeof s15.scrollPredominantAxis < "u" ? s15.scrollPredominantAxis : true, mouseWheelSmoothScroll: typeof s15.mouseWheelSmoothScroll < "u" ? s15.mouseWheelSmoothScroll : true, arrowSize: typeof s15.arrowSize < "u" ? s15.arrowSize : 11, listenOnDomNode: typeof s15.listenOnDomNode < "u" ? s15.listenOnDomNode : null, horizontal: typeof s15.horizontal < "u" ? s15.horizontal : 1, horizontalScrollbarSize: typeof s15.horizontalScrollbarSize < "u" ? s15.horizontalScrollbarSize : 10, horizontalSliderSize: typeof s15.horizontalSliderSize < "u" ? s15.horizontalSliderSize : 0, horizontalHasArrows: typeof s15.horizontalHasArrows < "u" ? s15.horizontalHasArrows : false, vertical: typeof s15.vertical < "u" ? s15.vertical : 1, verticalScrollbarSize: typeof s15.verticalScrollbarSize < "u" ? s15.verticalScrollbarSize : 10, verticalHasArrows: typeof s15.verticalHasArrows < "u" ? s15.verticalHasArrows : false, verticalSliderSize: typeof s15.verticalSliderSize < "u" ? s15.verticalSliderSize : 0, scrollByPage: typeof s15.scrollByPage < "u" ? s15.scrollByPage : false };
  return t.horizontalSliderSize = typeof s15.horizontalSliderSize < "u" ? s15.horizontalSliderSize : t.horizontalScrollbarSize, t.verticalSliderSize = typeof s15.verticalSliderSize < "u" ? s15.verticalSliderSize : t.verticalScrollbarSize, Te && (t.className += " mac"), t;
}
var zt2 = class extends D2 {
  constructor(e, i8, r8, n, o2, l2, a, u) {
    super();
    this._bufferService = r8;
    this._optionsService = a;
    this._renderService = u;
    this._onRequestScrollLines = this._register(new v2());
    this.onRequestScrollLines = this._onRequestScrollLines.event;
    this._isSyncing = false;
    this._isHandlingScroll = false;
    this._suppressOnScrollHandler = false;
    let h2 = this._register(new Ri({ forceIntegerValues: false, smoothScrollDuration: this._optionsService.rawOptions.smoothScrollDuration, scheduleAtNextAnimationFrame: (c) => mt(n.window, c) }));
    this._register(this._optionsService.onSpecificOptionChange("smoothScrollDuration", () => {
      h2.setSmoothScrollDuration(this._optionsService.rawOptions.smoothScrollDuration);
    })), this._scrollableElement = this._register(new Kr(i8, { vertical: 1, horizontal: 2, useShadows: false, mouseWheelSmoothScroll: true, ...this._getChangeOptions() }, h2)), this._register(this._optionsService.onMultipleOptionChange(["scrollSensitivity", "fastScrollSensitivity", "overviewRuler"], () => this._scrollableElement.updateOptions(this._getChangeOptions()))), this._register(o2.onProtocolChange((c) => {
      this._scrollableElement.updateOptions({ handleMouseWheel: !(c & 16) });
    })), this._scrollableElement.setScrollDimensions({ height: 0, scrollHeight: 0 }), this._register($.runAndSubscribe(l2.onChangeColors, () => {
      this._scrollableElement.getDomNode().style.backgroundColor = l2.colors.background.css;
    })), e.appendChild(this._scrollableElement.getDomNode()), this._register(C3(() => this._scrollableElement.getDomNode().remove())), this._styleElement = n.mainDocument.createElement("style"), i8.appendChild(this._styleElement), this._register(C3(() => this._styleElement.remove())), this._register($.runAndSubscribe(l2.onChangeColors, () => {
      this._styleElement.textContent = [".xterm .xterm-scrollable-element > .scrollbar > .slider {", `  background: ${l2.colors.scrollbarSliderBackground.css};`, "}", ".xterm .xterm-scrollable-element > .scrollbar > .slider:hover {", `  background: ${l2.colors.scrollbarSliderHoverBackground.css};`, "}", ".xterm .xterm-scrollable-element > .scrollbar > .slider.active {", `  background: ${l2.colors.scrollbarSliderActiveBackground.css};`, "}"].join(`
`);
    })), this._register(this._bufferService.onResize(() => this.queueSync())), this._register(this._bufferService.buffers.onBufferActivate(() => {
      this._latestYDisp = void 0, this.queueSync();
    })), this._register(this._bufferService.onScroll(() => this._sync())), this._register(this._scrollableElement.onScroll((c) => this._handleScroll(c)));
  }
  scrollLines(e) {
    let i8 = this._scrollableElement.getScrollPosition();
    this._scrollableElement.setScrollPosition({ reuseAnimation: true, scrollTop: i8.scrollTop + e * this._renderService.dimensions.css.cell.height });
  }
  scrollToLine(e, i8) {
    i8 && (this._latestYDisp = e), this._scrollableElement.setScrollPosition({ reuseAnimation: !i8, scrollTop: e * this._renderService.dimensions.css.cell.height });
  }
  _getChangeOptions() {
    var _a2;
    return { mouseWheelScrollSensitivity: this._optionsService.rawOptions.scrollSensitivity, fastScrollSensitivity: this._optionsService.rawOptions.fastScrollSensitivity, verticalScrollbarSize: ((_a2 = this._optionsService.rawOptions.overviewRuler) == null ? void 0 : _a2.width) || 14 };
  }
  queueSync(e) {
    e !== void 0 && (this._latestYDisp = e), this._queuedAnimationFrame === void 0 && (this._queuedAnimationFrame = this._renderService.addRefreshCallback(() => {
      this._queuedAnimationFrame = void 0, this._sync(this._latestYDisp);
    }));
  }
  _sync(e = this._bufferService.buffer.ydisp) {
    !this._renderService || this._isSyncing || (this._isSyncing = true, this._suppressOnScrollHandler = true, this._scrollableElement.setScrollDimensions({ height: this._renderService.dimensions.css.canvas.height, scrollHeight: this._renderService.dimensions.css.cell.height * this._bufferService.buffer.lines.length }), this._suppressOnScrollHandler = false, e !== this._latestYDisp && this._scrollableElement.setScrollPosition({ scrollTop: e * this._renderService.dimensions.css.cell.height }), this._isSyncing = false);
  }
  _handleScroll(e) {
    if (!this._renderService || this._isHandlingScroll || this._suppressOnScrollHandler) return;
    this._isHandlingScroll = true;
    let i8 = Math.round(e.scrollTop / this._renderService.dimensions.css.cell.height), r8 = i8 - this._bufferService.buffer.ydisp;
    r8 !== 0 && (this._latestYDisp = i8, this._onRequestScrollLines.fire(r8)), this._isHandlingScroll = false;
  }
};
zt2 = M2([S(2, F2), S(3, ae), S(4, rr), S(5, Re2), S(6, H2), S(7, ce)], zt2);
var Gt = class extends D2 {
  constructor(e, i8, r8, n, o2) {
    super();
    this._screenElement = e;
    this._bufferService = i8;
    this._coreBrowserService = r8;
    this._decorationService = n;
    this._renderService = o2;
    this._decorationElements = /* @__PURE__ */ new Map();
    this._altBufferIsActive = false;
    this._dimensionsChanged = false;
    this._container = document.createElement("div"), this._container.classList.add("xterm-decoration-container"), this._screenElement.appendChild(this._container), this._register(this._renderService.onRenderedViewportChange(() => this._doRefreshDecorations())), this._register(this._renderService.onDimensionsChange(() => {
      this._dimensionsChanged = true, this._queueRefresh();
    })), this._register(this._coreBrowserService.onDprChange(() => this._queueRefresh())), this._register(this._bufferService.buffers.onBufferActivate(() => {
      this._altBufferIsActive = this._bufferService.buffer === this._bufferService.buffers.alt;
    })), this._register(this._decorationService.onDecorationRegistered(() => this._queueRefresh())), this._register(this._decorationService.onDecorationRemoved((l2) => this._removeDecoration(l2))), this._register(C3(() => {
      this._container.remove(), this._decorationElements.clear();
    }));
  }
  _queueRefresh() {
    this._animationFrame === void 0 && (this._animationFrame = this._renderService.addRefreshCallback(() => {
      this._doRefreshDecorations(), this._animationFrame = void 0;
    }));
  }
  _doRefreshDecorations() {
    for (let e of this._decorationService.decorations) this._renderDecoration(e);
    this._dimensionsChanged = false;
  }
  _renderDecoration(e) {
    this._refreshStyle(e), this._dimensionsChanged && this._refreshXPosition(e);
  }
  _createElement(e) {
    var _a2;
    let i8 = this._coreBrowserService.mainDocument.createElement("div");
    i8.classList.add("xterm-decoration"), i8.classList.toggle("xterm-decoration-top-layer", ((_a2 = e == null ? void 0 : e.options) == null ? void 0 : _a2.layer) === "top"), i8.style.width = `${Math.round((e.options.width || 1) * this._renderService.dimensions.css.cell.width)}px`, i8.style.height = `${(e.options.height || 1) * this._renderService.dimensions.css.cell.height}px`, i8.style.top = `${(e.marker.line - this._bufferService.buffers.active.ydisp) * this._renderService.dimensions.css.cell.height}px`, i8.style.lineHeight = `${this._renderService.dimensions.css.cell.height}px`;
    let r8 = e.options.x ?? 0;
    return r8 && r8 > this._bufferService.cols && (i8.style.display = "none"), this._refreshXPosition(e, i8), i8;
  }
  _refreshStyle(e) {
    let i8 = e.marker.line - this._bufferService.buffers.active.ydisp;
    if (i8 < 0 || i8 >= this._bufferService.rows) e.element && (e.element.style.display = "none", e.onRenderEmitter.fire(e.element));
    else {
      let r8 = this._decorationElements.get(e);
      r8 || (r8 = this._createElement(e), e.element = r8, this._decorationElements.set(e, r8), this._container.appendChild(r8), e.onDispose(() => {
        this._decorationElements.delete(e), r8.remove();
      })), r8.style.display = this._altBufferIsActive ? "none" : "block", this._altBufferIsActive || (r8.style.width = `${Math.round((e.options.width || 1) * this._renderService.dimensions.css.cell.width)}px`, r8.style.height = `${(e.options.height || 1) * this._renderService.dimensions.css.cell.height}px`, r8.style.top = `${i8 * this._renderService.dimensions.css.cell.height}px`, r8.style.lineHeight = `${this._renderService.dimensions.css.cell.height}px`), e.onRenderEmitter.fire(r8);
    }
  }
  _refreshXPosition(e, i8 = e.element) {
    if (!i8) return;
    let r8 = e.options.x ?? 0;
    (e.options.anchor || "left") === "right" ? i8.style.right = r8 ? `${r8 * this._renderService.dimensions.css.cell.width}px` : "" : i8.style.left = r8 ? `${r8 * this._renderService.dimensions.css.cell.width}px` : "";
  }
  _removeDecoration(e) {
    var _a2;
    (_a2 = this._decorationElements.get(e)) == null ? void 0 : _a2.remove(), this._decorationElements.delete(e), e.dispose();
  }
};
Gt = M2([S(1, F2), S(2, ae), S(3, Be), S(4, ce)], Gt);
var Gr = class {
  constructor() {
    this._zones = [];
    this._zonePool = [];
    this._zonePoolIndex = 0;
    this._linePadding = { full: 0, left: 0, center: 0, right: 0 };
  }
  get zones() {
    return this._zonePool.length = Math.min(this._zonePool.length, this._zones.length), this._zones;
  }
  clear() {
    this._zones.length = 0, this._zonePoolIndex = 0;
  }
  addDecoration(t) {
    if (t.options.overviewRulerOptions) {
      for (let e of this._zones) if (e.color === t.options.overviewRulerOptions.color && e.position === t.options.overviewRulerOptions.position) {
        if (this._lineIntersectsZone(e, t.marker.line)) return;
        if (this._lineAdjacentToZone(e, t.marker.line, t.options.overviewRulerOptions.position)) {
          this._addLineToZone(e, t.marker.line);
          return;
        }
      }
      if (this._zonePoolIndex < this._zonePool.length) {
        this._zonePool[this._zonePoolIndex].color = t.options.overviewRulerOptions.color, this._zonePool[this._zonePoolIndex].position = t.options.overviewRulerOptions.position, this._zonePool[this._zonePoolIndex].startBufferLine = t.marker.line, this._zonePool[this._zonePoolIndex].endBufferLine = t.marker.line, this._zones.push(this._zonePool[this._zonePoolIndex++]);
        return;
      }
      this._zones.push({ color: t.options.overviewRulerOptions.color, position: t.options.overviewRulerOptions.position, startBufferLine: t.marker.line, endBufferLine: t.marker.line }), this._zonePool.push(this._zones[this._zones.length - 1]), this._zonePoolIndex++;
    }
  }
  setPadding(t) {
    this._linePadding = t;
  }
  _lineIntersectsZone(t, e) {
    return e >= t.startBufferLine && e <= t.endBufferLine;
  }
  _lineAdjacentToZone(t, e, i8) {
    return e >= t.startBufferLine - this._linePadding[i8 || "full"] && e <= t.endBufferLine + this._linePadding[i8 || "full"];
  }
  _addLineToZone(t, e) {
    t.startBufferLine = Math.min(t.startBufferLine, e), t.endBufferLine = Math.max(t.endBufferLine, e);
  }
};
var We3 = { full: 0, left: 0, center: 0, right: 0 }, at = { full: 0, left: 0, center: 0, right: 0 }, Li2 = { full: 0, left: 0, center: 0, right: 0 }, bt = class extends D2 {
  constructor(e, i8, r8, n, o2, l2, a, u) {
    var _a2;
    super();
    this._viewportElement = e;
    this._screenElement = i8;
    this._bufferService = r8;
    this._decorationService = n;
    this._renderService = o2;
    this._optionsService = l2;
    this._themeService = a;
    this._coreBrowserService = u;
    this._colorZoneStore = new Gr();
    this._shouldUpdateDimensions = true;
    this._shouldUpdateAnchor = true;
    this._lastKnownBufferLength = 0;
    this._canvas = this._coreBrowserService.mainDocument.createElement("canvas"), this._canvas.classList.add("xterm-decoration-overview-ruler"), this._refreshCanvasDimensions(), (_a2 = this._viewportElement.parentElement) == null ? void 0 : _a2.insertBefore(this._canvas, this._viewportElement), this._register(C3(() => {
      var _a3;
      return (_a3 = this._canvas) == null ? void 0 : _a3.remove();
    }));
    let h2 = this._canvas.getContext("2d");
    if (h2) this._ctx = h2;
    else throw new Error("Ctx cannot be null");
    this._register(this._decorationService.onDecorationRegistered(() => this._queueRefresh(void 0, true))), this._register(this._decorationService.onDecorationRemoved(() => this._queueRefresh(void 0, true))), this._register(this._renderService.onRenderedViewportChange(() => this._queueRefresh())), this._register(this._bufferService.buffers.onBufferActivate(() => {
      this._canvas.style.display = this._bufferService.buffer === this._bufferService.buffers.alt ? "none" : "block";
    })), this._register(this._bufferService.onScroll(() => {
      this._lastKnownBufferLength !== this._bufferService.buffers.normal.lines.length && (this._refreshDrawHeightConstants(), this._refreshColorZonePadding());
    })), this._register(this._renderService.onRender(() => {
      (!this._containerHeight || this._containerHeight !== this._screenElement.clientHeight) && (this._queueRefresh(true), this._containerHeight = this._screenElement.clientHeight);
    })), this._register(this._coreBrowserService.onDprChange(() => this._queueRefresh(true))), this._register(this._optionsService.onSpecificOptionChange("overviewRuler", () => this._queueRefresh(true))), this._register(this._themeService.onChangeColors(() => this._queueRefresh())), this._queueRefresh(true);
  }
  get _width() {
    var _a2;
    return ((_a2 = this._optionsService.options.overviewRuler) == null ? void 0 : _a2.width) || 0;
  }
  _refreshDrawConstants() {
    let e = Math.floor((this._canvas.width - 1) / 3), i8 = Math.ceil((this._canvas.width - 1) / 3);
    at.full = this._canvas.width, at.left = e, at.center = i8, at.right = e, this._refreshDrawHeightConstants(), Li2.full = 1, Li2.left = 1, Li2.center = 1 + at.left, Li2.right = 1 + at.left + at.center;
  }
  _refreshDrawHeightConstants() {
    We3.full = Math.round(2 * this._coreBrowserService.dpr);
    let e = this._canvas.height / this._bufferService.buffer.lines.length, i8 = Math.round(Math.max(Math.min(e, 12), 6) * this._coreBrowserService.dpr);
    We3.left = i8, We3.center = i8, We3.right = i8;
  }
  _refreshColorZonePadding() {
    this._colorZoneStore.setPadding({ full: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We3.full), left: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We3.left), center: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We3.center), right: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We3.right) }), this._lastKnownBufferLength = this._bufferService.buffers.normal.lines.length;
  }
  _refreshCanvasDimensions() {
    this._canvas.style.width = `${this._width}px`, this._canvas.width = Math.round(this._width * this._coreBrowserService.dpr), this._canvas.style.height = `${this._screenElement.clientHeight}px`, this._canvas.height = Math.round(this._screenElement.clientHeight * this._coreBrowserService.dpr), this._refreshDrawConstants(), this._refreshColorZonePadding();
  }
  _refreshDecorations() {
    this._shouldUpdateDimensions && this._refreshCanvasDimensions(), this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height), this._colorZoneStore.clear();
    for (let i8 of this._decorationService.decorations) this._colorZoneStore.addDecoration(i8);
    this._ctx.lineWidth = 1, this._renderRulerOutline();
    let e = this._colorZoneStore.zones;
    for (let i8 of e) i8.position !== "full" && this._renderColorZone(i8);
    for (let i8 of e) i8.position === "full" && this._renderColorZone(i8);
    this._shouldUpdateDimensions = false, this._shouldUpdateAnchor = false;
  }
  _renderRulerOutline() {
    this._ctx.fillStyle = this._themeService.colors.overviewRulerBorder.css, this._ctx.fillRect(0, 0, 1, this._canvas.height), this._optionsService.rawOptions.overviewRuler.showTopBorder && this._ctx.fillRect(1, 0, this._canvas.width - 1, 1), this._optionsService.rawOptions.overviewRuler.showBottomBorder && this._ctx.fillRect(1, this._canvas.height - 1, this._canvas.width - 1, this._canvas.height);
  }
  _renderColorZone(e) {
    this._ctx.fillStyle = e.color, this._ctx.fillRect(Li2[e.position || "full"], Math.round((this._canvas.height - 1) * (e.startBufferLine / this._bufferService.buffers.active.lines.length) - We3[e.position || "full"] / 2), at[e.position || "full"], Math.round((this._canvas.height - 1) * ((e.endBufferLine - e.startBufferLine) / this._bufferService.buffers.active.lines.length) + We3[e.position || "full"]));
  }
  _queueRefresh(e, i8) {
    this._shouldUpdateDimensions = e || this._shouldUpdateDimensions, this._shouldUpdateAnchor = i8 || this._shouldUpdateAnchor, this._animationFrame === void 0 && (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => {
      this._refreshDecorations(), this._animationFrame = void 0;
    }));
  }
};
bt = M2([S(2, F2), S(3, Be), S(4, ce), S(5, H2), S(6, Re2), S(7, ae)], bt);
var b;
((E) => (E.NUL = "\0", E.SOH = "", E.STX = "", E.ETX = "", E.EOT = "", E.ENQ = "", E.ACK = "", E.BEL = "\x07", E.BS = "\b", E.HT = "	", E.LF = `
`, E.VT = "\v", E.FF = "\f", E.CR = "\r", E.SO = "", E.SI = "", E.DLE = "", E.DC1 = "", E.DC2 = "", E.DC3 = "", E.DC4 = "", E.NAK = "", E.SYN = "", E.ETB = "", E.CAN = "", E.EM = "", E.SUB = "", E.ESC = "\x1B", E.FS = "", E.GS = "", E.RS = "", E.US = "", E.SP = " ", E.DEL = ""))(b || (b = {}));
var Ai;
((g2) => (g2.PAD = "", g2.HOP = "", g2.BPH = "", g2.NBH = "", g2.IND = "", g2.NEL = "", g2.SSA = "", g2.ESA = "", g2.HTS = "", g2.HTJ = "", g2.VTS = "", g2.PLD = "", g2.PLU = "", g2.RI = "", g2.SS2 = "", g2.SS3 = "", g2.DCS = "", g2.PU1 = "", g2.PU2 = "", g2.STS = "", g2.CCH = "", g2.MW = "", g2.SPA = "", g2.EPA = "", g2.SOS = "", g2.SGCI = "", g2.SCI = "", g2.CSI = "", g2.ST = "", g2.OSC = "", g2.PM = "", g2.APC = ""))(Ai || (Ai = {}));
var fs;
((t) => t.ST = `${b.ESC}\\`)(fs || (fs = {}));
var $t = class {
  constructor(t, e, i8, r8, n, o2) {
    this._textarea = t;
    this._compositionView = e;
    this._bufferService = i8;
    this._optionsService = r8;
    this._coreService = n;
    this._renderService = o2;
    this._isComposing = false, this._isSendingComposition = false, this._compositionPosition = { start: 0, end: 0 }, this._dataAlreadySent = "";
  }
  get isComposing() {
    return this._isComposing;
  }
  compositionstart() {
    this._isComposing = true, this._compositionPosition.start = this._textarea.value.length, this._compositionView.textContent = "", this._dataAlreadySent = "", this._compositionView.classList.add("active");
  }
  compositionupdate(t) {
    this._compositionView.textContent = t.data, this.updateCompositionElements(), setTimeout(() => {
      this._compositionPosition.end = this._textarea.value.length;
    }, 0);
  }
  compositionend() {
    this._finalizeComposition(true);
  }
  keydown(t) {
    if (this._isComposing || this._isSendingComposition) {
      if (t.keyCode === 20 || t.keyCode === 229 || t.keyCode === 16 || t.keyCode === 17 || t.keyCode === 18) return false;
      this._finalizeComposition(false);
    }
    return t.keyCode === 229 ? (this._handleAnyTextareaChanges(), false) : true;
  }
  _finalizeComposition(t) {
    if (this._compositionView.classList.remove("active"), this._isComposing = false, t) {
      let e = { start: this._compositionPosition.start, end: this._compositionPosition.end };
      this._isSendingComposition = true, setTimeout(() => {
        if (this._isSendingComposition) {
          this._isSendingComposition = false;
          let i8;
          e.start += this._dataAlreadySent.length, this._isComposing ? i8 = this._textarea.value.substring(e.start, this._compositionPosition.start) : i8 = this._textarea.value.substring(e.start), i8.length > 0 && this._coreService.triggerDataEvent(i8, true);
        }
      }, 0);
    } else {
      this._isSendingComposition = false;
      let e = this._textarea.value.substring(this._compositionPosition.start, this._compositionPosition.end);
      this._coreService.triggerDataEvent(e, true);
    }
  }
  _handleAnyTextareaChanges() {
    let t = this._textarea.value;
    setTimeout(() => {
      if (!this._isComposing) {
        let e = this._textarea.value, i8 = e.replace(t, "");
        this._dataAlreadySent = i8, e.length > t.length ? this._coreService.triggerDataEvent(i8, true) : e.length < t.length ? this._coreService.triggerDataEvent(`${b.DEL}`, true) : e.length === t.length && e !== t && this._coreService.triggerDataEvent(e, true);
      }
    }, 0);
  }
  updateCompositionElements(t) {
    if (this._isComposing) {
      if (this._bufferService.buffer.isCursorInViewport) {
        let e = Math.min(this._bufferService.buffer.x, this._bufferService.cols - 1), i8 = this._renderService.dimensions.css.cell.height, r8 = this._bufferService.buffer.y * this._renderService.dimensions.css.cell.height, n = e * this._renderService.dimensions.css.cell.width;
        this._compositionView.style.left = n + "px", this._compositionView.style.top = r8 + "px", this._compositionView.style.height = i8 + "px", this._compositionView.style.lineHeight = i8 + "px", this._compositionView.style.fontFamily = this._optionsService.rawOptions.fontFamily, this._compositionView.style.fontSize = this._optionsService.rawOptions.fontSize + "px";
        let o2 = this._compositionView.getBoundingClientRect();
        this._textarea.style.left = n + "px", this._textarea.style.top = r8 + "px", this._textarea.style.width = Math.max(o2.width, 1) + "px", this._textarea.style.height = Math.max(o2.height, 1) + "px", this._textarea.style.lineHeight = o2.height + "px";
      }
      t || setTimeout(() => this.updateCompositionElements(true), 0);
    }
  }
};
$t = M2([S(2, F2), S(3, H2), S(4, ge), S(5, ce)], $t);
var ue = 0, he2 = 0, de2 = 0, J = 0, ps = { css: "#00000000", rgba: 0 }, j;
((i8) => {
  function s15(r8, n, o2, l2) {
    return l2 !== void 0 ? `#${vt(r8)}${vt(n)}${vt(o2)}${vt(l2)}` : `#${vt(r8)}${vt(n)}${vt(o2)}`;
  }
  i8.toCss = s15;
  function t(r8, n, o2, l2 = 255) {
    return (r8 << 24 | n << 16 | o2 << 8 | l2) >>> 0;
  }
  i8.toRgba = t;
  function e(r8, n, o2, l2) {
    return { css: i8.toCss(r8, n, o2, l2), rgba: i8.toRgba(r8, n, o2, l2) };
  }
  i8.toColor = e;
})(j || (j = {}));
var U;
((l2) => {
  function s15(a, u) {
    if (J = (u.rgba & 255) / 255, J === 1) return { css: u.css, rgba: u.rgba };
    let h2 = u.rgba >> 24 & 255, c = u.rgba >> 16 & 255, d = u.rgba >> 8 & 255, _3 = a.rgba >> 24 & 255, p = a.rgba >> 16 & 255, m2 = a.rgba >> 8 & 255;
    ue = _3 + Math.round((h2 - _3) * J), he2 = p + Math.round((c - p) * J), de2 = m2 + Math.round((d - m2) * J);
    let f = j.toCss(ue, he2, de2), A2 = j.toRgba(ue, he2, de2);
    return { css: f, rgba: A2 };
  }
  l2.blend = s15;
  function t(a) {
    return (a.rgba & 255) === 255;
  }
  l2.isOpaque = t;
  function e(a, u, h2) {
    let c = $r.ensureContrastRatio(a.rgba, u.rgba, h2);
    if (c) return j.toColor(c >> 24 & 255, c >> 16 & 255, c >> 8 & 255);
  }
  l2.ensureContrastRatio = e;
  function i8(a) {
    let u = (a.rgba | 255) >>> 0;
    return [ue, he2, de2] = $r.toChannels(u), { css: j.toCss(ue, he2, de2), rgba: u };
  }
  l2.opaque = i8;
  function r8(a, u) {
    return J = Math.round(u * 255), [ue, he2, de2] = $r.toChannels(a.rgba), { css: j.toCss(ue, he2, de2, J), rgba: j.toRgba(ue, he2, de2, J) };
  }
  l2.opacity = r8;
  function n(a, u) {
    return J = a.rgba & 255, r8(a, J * u / 255);
  }
  l2.multiplyOpacity = n;
  function o2(a) {
    return [a.rgba >> 24 & 255, a.rgba >> 16 & 255, a.rgba >> 8 & 255];
  }
  l2.toColorRGB = o2;
})(U || (U = {}));
var z;
((i8) => {
  let s15, t;
  try {
    let r8 = document.createElement("canvas");
    r8.width = 1, r8.height = 1;
    let n = r8.getContext("2d", { willReadFrequently: true });
    n && (s15 = n, s15.globalCompositeOperation = "copy", t = s15.createLinearGradient(0, 0, 1, 1));
  } catch {
  }
  function e(r8) {
    if (r8.match(/#[\da-f]{3,8}/i)) switch (r8.length) {
      case 4:
        return ue = parseInt(r8.slice(1, 2).repeat(2), 16), he2 = parseInt(r8.slice(2, 3).repeat(2), 16), de2 = parseInt(r8.slice(3, 4).repeat(2), 16), j.toColor(ue, he2, de2);
      case 5:
        return ue = parseInt(r8.slice(1, 2).repeat(2), 16), he2 = parseInt(r8.slice(2, 3).repeat(2), 16), de2 = parseInt(r8.slice(3, 4).repeat(2), 16), J = parseInt(r8.slice(4, 5).repeat(2), 16), j.toColor(ue, he2, de2, J);
      case 7:
        return { css: r8, rgba: (parseInt(r8.slice(1), 16) << 8 | 255) >>> 0 };
      case 9:
        return { css: r8, rgba: parseInt(r8.slice(1), 16) >>> 0 };
    }
    let n = r8.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*(0|1|\d?\.(\d+))\s*)?\)/);
    if (n) return ue = parseInt(n[1]), he2 = parseInt(n[2]), de2 = parseInt(n[3]), J = Math.round((n[5] === void 0 ? 1 : parseFloat(n[5])) * 255), j.toColor(ue, he2, de2, J);
    if (!s15 || !t) throw new Error("css.toColor: Unsupported css format");
    if (s15.fillStyle = t, s15.fillStyle = r8, typeof s15.fillStyle != "string") throw new Error("css.toColor: Unsupported css format");
    if (s15.fillRect(0, 0, 1, 1), [ue, he2, de2, J] = s15.getImageData(0, 0, 1, 1).data, J !== 255) throw new Error("css.toColor: Unsupported css format");
    return { rgba: j.toRgba(ue, he2, de2, J), css: r8 };
  }
  i8.toColor = e;
})(z || (z = {}));
var ve;
((e) => {
  function s15(i8) {
    return t(i8 >> 16 & 255, i8 >> 8 & 255, i8 & 255);
  }
  e.relativeLuminance = s15;
  function t(i8, r8, n) {
    let o2 = i8 / 255, l2 = r8 / 255, a = n / 255, u = o2 <= 0.03928 ? o2 / 12.92 : Math.pow((o2 + 0.055) / 1.055, 2.4), h2 = l2 <= 0.03928 ? l2 / 12.92 : Math.pow((l2 + 0.055) / 1.055, 2.4), c = a <= 0.03928 ? a / 12.92 : Math.pow((a + 0.055) / 1.055, 2.4);
    return u * 0.2126 + h2 * 0.7152 + c * 0.0722;
  }
  e.relativeLuminance2 = t;
})(ve || (ve = {}));
var $r;
((n) => {
  function s15(o2, l2) {
    if (J = (l2 & 255) / 255, J === 1) return l2;
    let a = l2 >> 24 & 255, u = l2 >> 16 & 255, h2 = l2 >> 8 & 255, c = o2 >> 24 & 255, d = o2 >> 16 & 255, _3 = o2 >> 8 & 255;
    return ue = c + Math.round((a - c) * J), he2 = d + Math.round((u - d) * J), de2 = _3 + Math.round((h2 - _3) * J), j.toRgba(ue, he2, de2);
  }
  n.blend = s15;
  function t(o2, l2, a) {
    let u = ve.relativeLuminance(o2 >> 8), h2 = ve.relativeLuminance(l2 >> 8);
    if (Xe(u, h2) < a) {
      if (h2 < u) {
        let p = e(o2, l2, a), m2 = Xe(u, ve.relativeLuminance(p >> 8));
        if (m2 < a) {
          let f = i8(o2, l2, a), A2 = Xe(u, ve.relativeLuminance(f >> 8));
          return m2 > A2 ? p : f;
        }
        return p;
      }
      let d = i8(o2, l2, a), _3 = Xe(u, ve.relativeLuminance(d >> 8));
      if (_3 < a) {
        let p = e(o2, l2, a), m2 = Xe(u, ve.relativeLuminance(p >> 8));
        return _3 > m2 ? d : p;
      }
      return d;
    }
  }
  n.ensureContrastRatio = t;
  function e(o2, l2, a) {
    let u = o2 >> 24 & 255, h2 = o2 >> 16 & 255, c = o2 >> 8 & 255, d = l2 >> 24 & 255, _3 = l2 >> 16 & 255, p = l2 >> 8 & 255, m2 = Xe(ve.relativeLuminance2(d, _3, p), ve.relativeLuminance2(u, h2, c));
    for (; m2 < a && (d > 0 || _3 > 0 || p > 0); ) d -= Math.max(0, Math.ceil(d * 0.1)), _3 -= Math.max(0, Math.ceil(_3 * 0.1)), p -= Math.max(0, Math.ceil(p * 0.1)), m2 = Xe(ve.relativeLuminance2(d, _3, p), ve.relativeLuminance2(u, h2, c));
    return (d << 24 | _3 << 16 | p << 8 | 255) >>> 0;
  }
  n.reduceLuminance = e;
  function i8(o2, l2, a) {
    let u = o2 >> 24 & 255, h2 = o2 >> 16 & 255, c = o2 >> 8 & 255, d = l2 >> 24 & 255, _3 = l2 >> 16 & 255, p = l2 >> 8 & 255, m2 = Xe(ve.relativeLuminance2(d, _3, p), ve.relativeLuminance2(u, h2, c));
    for (; m2 < a && (d < 255 || _3 < 255 || p < 255); ) d = Math.min(255, d + Math.ceil((255 - d) * 0.1)), _3 = Math.min(255, _3 + Math.ceil((255 - _3) * 0.1)), p = Math.min(255, p + Math.ceil((255 - p) * 0.1)), m2 = Xe(ve.relativeLuminance2(d, _3, p), ve.relativeLuminance2(u, h2, c));
    return (d << 24 | _3 << 16 | p << 8 | 255) >>> 0;
  }
  n.increaseLuminance = i8;
  function r8(o2) {
    return [o2 >> 24 & 255, o2 >> 16 & 255, o2 >> 8 & 255, o2 & 255];
  }
  n.toChannels = r8;
})($r || ($r = {}));
function vt(s15) {
  let t = s15.toString(16);
  return t.length < 2 ? "0" + t : t;
}
function Xe(s15, t) {
  return s15 < t ? (t + 0.05) / (s15 + 0.05) : (s15 + 0.05) / (t + 0.05);
}
var Vr = class extends De3 {
  constructor(e, i8, r8) {
    super();
    this.content = 0;
    this.combinedData = "";
    this.fg = e.fg, this.bg = e.bg, this.combinedData = i8, this._width = r8;
  }
  isCombined() {
    return 2097152;
  }
  getWidth() {
    return this._width;
  }
  getChars() {
    return this.combinedData;
  }
  getCode() {
    return 2097151;
  }
  setFromCharData(e) {
    throw new Error("not implemented");
  }
  getAsCharData() {
    return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
  }
}, ct = class {
  constructor(t) {
    this._bufferService = t;
    this._characterJoiners = [];
    this._nextCharacterJoinerId = 0;
    this._workCell = new q();
  }
  register(t) {
    let e = { id: this._nextCharacterJoinerId++, handler: t };
    return this._characterJoiners.push(e), e.id;
  }
  deregister(t) {
    for (let e = 0; e < this._characterJoiners.length; e++) if (this._characterJoiners[e].id === t) return this._characterJoiners.splice(e, 1), true;
    return false;
  }
  getJoinedCharacters(t) {
    if (this._characterJoiners.length === 0) return [];
    let e = this._bufferService.buffer.lines.get(t);
    if (!e || e.length === 0) return [];
    let i8 = [], r8 = e.translateToString(true), n = 0, o2 = 0, l2 = 0, a = e.getFg(0), u = e.getBg(0);
    for (let h2 = 0; h2 < e.getTrimmedLength(); h2++) if (e.loadCell(h2, this._workCell), this._workCell.getWidth() !== 0) {
      if (this._workCell.fg !== a || this._workCell.bg !== u) {
        if (h2 - n > 1) {
          let c = this._getJoinedRanges(r8, l2, o2, e, n);
          for (let d = 0; d < c.length; d++) i8.push(c[d]);
        }
        n = h2, l2 = o2, a = this._workCell.fg, u = this._workCell.bg;
      }
      o2 += this._workCell.getChars().length || we2.length;
    }
    if (this._bufferService.cols - n > 1) {
      let h2 = this._getJoinedRanges(r8, l2, o2, e, n);
      for (let c = 0; c < h2.length; c++) i8.push(h2[c]);
    }
    return i8;
  }
  _getJoinedRanges(t, e, i8, r8, n) {
    let o2 = t.substring(e, i8), l2 = [];
    try {
      l2 = this._characterJoiners[0].handler(o2);
    } catch (a) {
      console.error(a);
    }
    for (let a = 1; a < this._characterJoiners.length; a++) try {
      let u = this._characterJoiners[a].handler(o2);
      for (let h2 = 0; h2 < u.length; h2++) ct._mergeRanges(l2, u[h2]);
    } catch (u) {
      console.error(u);
    }
    return this._stringRangesToCellRanges(l2, r8, n), l2;
  }
  _stringRangesToCellRanges(t, e, i8) {
    let r8 = 0, n = false, o2 = 0, l2 = t[r8];
    if (l2) {
      for (let a = i8; a < this._bufferService.cols; a++) {
        let u = e.getWidth(a), h2 = e.getString(a).length || we2.length;
        if (u !== 0) {
          if (!n && l2[0] <= o2 && (l2[0] = a, n = true), l2[1] <= o2) {
            if (l2[1] = a, l2 = t[++r8], !l2) break;
            l2[0] <= o2 ? (l2[0] = a, n = true) : n = false;
          }
          o2 += h2;
        }
      }
      l2 && (l2[1] = this._bufferService.cols);
    }
  }
  static _mergeRanges(t, e) {
    let i8 = false;
    for (let r8 = 0; r8 < t.length; r8++) {
      let n = t[r8];
      if (i8) {
        if (e[1] <= n[0]) return t[r8 - 1][1] = e[1], t;
        if (e[1] <= n[1]) return t[r8 - 1][1] = Math.max(e[1], n[1]), t.splice(r8, 1), t;
        t.splice(r8, 1), r8--;
      } else {
        if (e[1] <= n[0]) return t.splice(r8, 0, e), t;
        if (e[1] <= n[1]) return n[0] = Math.min(e[0], n[0]), t;
        e[0] < n[1] && (n[0] = Math.min(e[0], n[0]), i8 = true);
        continue;
      }
    }
    return i8 ? t[t.length - 1][1] = e[1] : t.push(e), t;
  }
};
ct = M2([S(0, F2)], ct);
function Oa(s15) {
  return 57508 <= s15 && s15 <= 57558;
}
function Ba(s15) {
  return 9472 <= s15 && s15 <= 9631;
}
function $o(s15) {
  return Oa(s15) || Ba(s15);
}
function Vo() {
  return { css: { canvas: qr(), cell: qr() }, device: { canvas: qr(), cell: qr(), char: { width: 0, height: 0, left: 0, top: 0 } } };
}
function qr() {
  return { width: 0, height: 0 };
}
var Vt2 = class {
  constructor(t, e, i8, r8, n, o2, l2) {
    this._document = t;
    this._characterJoinerService = e;
    this._optionsService = i8;
    this._coreBrowserService = r8;
    this._coreService = n;
    this._decorationService = o2;
    this._themeService = l2;
    this._workCell = new q();
    this._columnSelectMode = false;
    this.defaultSpacing = 0;
  }
  handleSelectionChanged(t, e, i8) {
    this._selectionStart = t, this._selectionEnd = e, this._columnSelectMode = i8;
  }
  createRow(t, e, i8, r8, n, o2, l2, a, u, h2, c) {
    let d = [], _3 = this._characterJoinerService.getJoinedCharacters(e), p = this._themeService.colors, m2 = t.getNoBgTrimmedLength();
    i8 && m2 < o2 + 1 && (m2 = o2 + 1);
    let f, A2 = 0, R = "", O2 = 0, I2 = 0, k3 = 0, P3 = 0, oe = false, Me3 = 0, Pe2 = false, Ke2 = 0, di = 0, V2 = [], Qe2 = h2 !== -1 && c !== -1;
    for (let y = 0; y < m2; y++) {
      t.loadCell(y, this._workCell);
      let T = this._workCell.getWidth();
      if (T === 0) continue;
      let g2 = false, w2 = y >= di, E = y, x = this._workCell;
      if (_3.length > 0 && y === _3[0][0] && w2) {
        let W2 = _3.shift(), An2 = this._isCellInSelection(W2[0], e);
        for (O2 = W2[0] + 1; O2 < W2[1]; O2++) w2 && (w2 = An2 === this._isCellInSelection(O2, e));
        w2 && (w2 = !i8 || o2 < W2[0] || o2 >= W2[1]), w2 ? (g2 = true, x = new Vr(this._workCell, t.translateToString(true, W2[0], W2[1]), W2[1] - W2[0]), E = W2[1] - 1, T = x.getWidth()) : di = W2[1];
      }
      let N2 = this._isCellInSelection(y, e), Z2 = i8 && y === o2, te3 = Qe2 && y >= h2 && y <= c, Oe2 = false;
      this._decorationService.forEachDecorationAtCell(y, e, void 0, (W2) => {
        Oe2 = true;
      });
      let ze2 = x.getChars() || we2;
      if (ze2 === " " && (x.isUnderline() || x.isOverline()) && (ze2 = " "), Ke2 = T * a - u.get(ze2, x.isBold(), x.isItalic()), !f) f = this._document.createElement("span");
      else if (A2 && (N2 && Pe2 || !N2 && !Pe2 && x.bg === I2) && (N2 && Pe2 && p.selectionForeground || x.fg === k3) && x.extended.ext === P3 && te3 === oe && Ke2 === Me3 && !Z2 && !g2 && !Oe2 && w2) {
        x.isInvisible() ? R += we2 : R += ze2, A2++;
        continue;
      } else A2 && (f.textContent = R), f = this._document.createElement("span"), A2 = 0, R = "";
      if (I2 = x.bg, k3 = x.fg, P3 = x.extended.ext, oe = te3, Me3 = Ke2, Pe2 = N2, g2 && o2 >= y && o2 <= E && (o2 = y), !this._coreService.isCursorHidden && Z2 && this._coreService.isCursorInitialized) {
        if (V2.push("xterm-cursor"), this._coreBrowserService.isFocused) l2 && V2.push("xterm-cursor-blink"), V2.push(r8 === "bar" ? "xterm-cursor-bar" : r8 === "underline" ? "xterm-cursor-underline" : "xterm-cursor-block");
        else if (n) switch (n) {
          case "outline":
            V2.push("xterm-cursor-outline");
            break;
          case "block":
            V2.push("xterm-cursor-block");
            break;
          case "bar":
            V2.push("xterm-cursor-bar");
            break;
          case "underline":
            V2.push("xterm-cursor-underline");
            break;
        }
      }
      if (x.isBold() && V2.push("xterm-bold"), x.isItalic() && V2.push("xterm-italic"), x.isDim() && V2.push("xterm-dim"), x.isInvisible() ? R = we2 : R = x.getChars() || we2, x.isUnderline() && (V2.push(`xterm-underline-${x.extended.underlineStyle}`), R === " " && (R = " "), !x.isUnderlineColorDefault())) if (x.isUnderlineColorRGB()) f.style.textDecorationColor = `rgb(${De3.toColorRGB(x.getUnderlineColor()).join(",")})`;
      else {
        let W2 = x.getUnderlineColor();
        this._optionsService.rawOptions.drawBoldTextInBrightColors && x.isBold() && W2 < 8 && (W2 += 8), f.style.textDecorationColor = p.ansi[W2].css;
      }
      x.isOverline() && (V2.push("xterm-overline"), R === " " && (R = " ")), x.isStrikethrough() && V2.push("xterm-strikethrough"), te3 && (f.style.textDecoration = "underline");
      let le2 = x.getFgColor(), et2 = x.getFgColorMode(), me2 = x.getBgColor(), ht = x.getBgColorMode(), fi2 = !!x.isInverse();
      if (fi2) {
        let W2 = le2;
        le2 = me2, me2 = W2;
        let An2 = et2;
        et2 = ht, ht = An2;
      }
      let tt2, Qi2, pi2 = false;
      this._decorationService.forEachDecorationAtCell(y, e, void 0, (W2) => {
        W2.options.layer !== "top" && pi2 || (W2.backgroundColorRGB && (ht = 50331648, me2 = W2.backgroundColorRGB.rgba >> 8 & 16777215, tt2 = W2.backgroundColorRGB), W2.foregroundColorRGB && (et2 = 50331648, le2 = W2.foregroundColorRGB.rgba >> 8 & 16777215, Qi2 = W2.foregroundColorRGB), pi2 = W2.options.layer === "top");
      }), !pi2 && N2 && (tt2 = this._coreBrowserService.isFocused ? p.selectionBackgroundOpaque : p.selectionInactiveBackgroundOpaque, me2 = tt2.rgba >> 8 & 16777215, ht = 50331648, pi2 = true, p.selectionForeground && (et2 = 50331648, le2 = p.selectionForeground.rgba >> 8 & 16777215, Qi2 = p.selectionForeground)), pi2 && V2.push("xterm-decoration-top");
      let it2;
      switch (ht) {
        case 16777216:
        case 33554432:
          it2 = p.ansi[me2], V2.push(`xterm-bg-${me2}`);
          break;
        case 50331648:
          it2 = j.toColor(me2 >> 16, me2 >> 8 & 255, me2 & 255), this._addStyle(f, `background-color:#${qo((me2 >>> 0).toString(16), "0", 6)}`);
          break;
        case 0:
        default:
          fi2 ? (it2 = p.foreground, V2.push(`xterm-bg-${257}`)) : it2 = p.background;
      }
      switch (tt2 || x.isDim() && (tt2 = U.multiplyOpacity(it2, 0.5)), et2) {
        case 16777216:
        case 33554432:
          x.isBold() && le2 < 8 && this._optionsService.rawOptions.drawBoldTextInBrightColors && (le2 += 8), this._applyMinimumContrast(f, it2, p.ansi[le2], x, tt2, void 0) || V2.push(`xterm-fg-${le2}`);
          break;
        case 50331648:
          let W2 = j.toColor(le2 >> 16 & 255, le2 >> 8 & 255, le2 & 255);
          this._applyMinimumContrast(f, it2, W2, x, tt2, Qi2) || this._addStyle(f, `color:#${qo(le2.toString(16), "0", 6)}`);
          break;
        case 0:
        default:
          this._applyMinimumContrast(f, it2, p.foreground, x, tt2, Qi2) || fi2 && V2.push(`xterm-fg-${257}`);
      }
      V2.length && (f.className = V2.join(" "), V2.length = 0), !Z2 && !g2 && !Oe2 && w2 ? A2++ : f.textContent = R, Ke2 !== this.defaultSpacing && (f.style.letterSpacing = `${Ke2}px`), d.push(f), y = E;
    }
    return f && A2 && (f.textContent = R), d;
  }
  _applyMinimumContrast(t, e, i8, r8, n, o2) {
    if (this._optionsService.rawOptions.minimumContrastRatio === 1 || $o(r8.getCode())) return false;
    let l2 = this._getContrastCache(r8), a;
    if (!n && !o2 && (a = l2.getColor(e.rgba, i8.rgba)), a === void 0) {
      let u = this._optionsService.rawOptions.minimumContrastRatio / (r8.isDim() ? 2 : 1);
      a = U.ensureContrastRatio(n || e, o2 || i8, u), l2.setColor((n || e).rgba, (o2 || i8).rgba, a ?? null);
    }
    return a ? (this._addStyle(t, `color:${a.css}`), true) : false;
  }
  _getContrastCache(t) {
    return t.isDim() ? this._themeService.colors.halfContrastCache : this._themeService.colors.contrastCache;
  }
  _addStyle(t, e) {
    t.setAttribute("style", `${t.getAttribute("style") || ""}${e};`);
  }
  _isCellInSelection(t, e) {
    let i8 = this._selectionStart, r8 = this._selectionEnd;
    return !i8 || !r8 ? false : this._columnSelectMode ? i8[0] <= r8[0] ? t >= i8[0] && e >= i8[1] && t < r8[0] && e <= r8[1] : t < i8[0] && e >= i8[1] && t >= r8[0] && e <= r8[1] : e > i8[1] && e < r8[1] || i8[1] === r8[1] && e === i8[1] && t >= i8[0] && t < r8[0] || i8[1] < r8[1] && e === r8[1] && t < r8[0] || i8[1] < r8[1] && e === i8[1] && t >= i8[0];
  }
};
Vt2 = M2([S(1, or), S(2, H2), S(3, ae), S(4, ge), S(5, Be), S(6, Re2)], Vt2);
function qo(s15, t, e) {
  for (; s15.length < e; ) s15 = t + s15;
  return s15;
}
var Yr = class {
  constructor(t, e) {
    this._flat = new Float32Array(256);
    this._font = "";
    this._fontSize = 0;
    this._weight = "normal";
    this._weightBold = "bold";
    this._measureElements = [];
    this._container = t.createElement("div"), this._container.classList.add("xterm-width-cache-measure-container"), this._container.setAttribute("aria-hidden", "true"), this._container.style.whiteSpace = "pre", this._container.style.fontKerning = "none";
    let i8 = t.createElement("span");
    i8.classList.add("xterm-char-measure-element");
    let r8 = t.createElement("span");
    r8.classList.add("xterm-char-measure-element"), r8.style.fontWeight = "bold";
    let n = t.createElement("span");
    n.classList.add("xterm-char-measure-element"), n.style.fontStyle = "italic";
    let o2 = t.createElement("span");
    o2.classList.add("xterm-char-measure-element"), o2.style.fontWeight = "bold", o2.style.fontStyle = "italic", this._measureElements = [i8, r8, n, o2], this._container.appendChild(i8), this._container.appendChild(r8), this._container.appendChild(n), this._container.appendChild(o2), e.appendChild(this._container), this.clear();
  }
  dispose() {
    this._container.remove(), this._measureElements.length = 0, this._holey = void 0;
  }
  clear() {
    this._flat.fill(-9999), this._holey = /* @__PURE__ */ new Map();
  }
  setFont(t, e, i8, r8) {
    t === this._font && e === this._fontSize && i8 === this._weight && r8 === this._weightBold || (this._font = t, this._fontSize = e, this._weight = i8, this._weightBold = r8, this._container.style.fontFamily = this._font, this._container.style.fontSize = `${this._fontSize}px`, this._measureElements[0].style.fontWeight = `${i8}`, this._measureElements[1].style.fontWeight = `${r8}`, this._measureElements[2].style.fontWeight = `${i8}`, this._measureElements[3].style.fontWeight = `${r8}`, this.clear());
  }
  get(t, e, i8) {
    let r8 = 0;
    if (!e && !i8 && t.length === 1 && (r8 = t.charCodeAt(0)) < 256) {
      if (this._flat[r8] !== -9999) return this._flat[r8];
      let l2 = this._measure(t, 0);
      return l2 > 0 && (this._flat[r8] = l2), l2;
    }
    let n = t;
    e && (n += "B"), i8 && (n += "I");
    let o2 = this._holey.get(n);
    if (o2 === void 0) {
      let l2 = 0;
      e && (l2 |= 1), i8 && (l2 |= 2), o2 = this._measure(t, l2), o2 > 0 && this._holey.set(n, o2);
    }
    return o2;
  }
  _measure(t, e) {
    let i8 = this._measureElements[e];
    return i8.textContent = t.repeat(32), i8.offsetWidth / 32;
  }
};
var ms = class {
  constructor() {
    this.clear();
  }
  clear() {
    this.hasSelection = false, this.columnSelectMode = false, this.viewportStartRow = 0, this.viewportEndRow = 0, this.viewportCappedStartRow = 0, this.viewportCappedEndRow = 0, this.startCol = 0, this.endCol = 0, this.selectionStart = void 0, this.selectionEnd = void 0;
  }
  update(t, e, i8, r8 = false) {
    if (this.selectionStart = e, this.selectionEnd = i8, !e || !i8 || e[0] === i8[0] && e[1] === i8[1]) {
      this.clear();
      return;
    }
    let n = t.buffers.active.ydisp, o2 = e[1] - n, l2 = i8[1] - n, a = Math.max(o2, 0), u = Math.min(l2, t.rows - 1);
    if (a >= t.rows || u < 0) {
      this.clear();
      return;
    }
    this.hasSelection = true, this.columnSelectMode = r8, this.viewportStartRow = o2, this.viewportEndRow = l2, this.viewportCappedStartRow = a, this.viewportCappedEndRow = u, this.startCol = e[0], this.endCol = i8[0];
  }
  isCellSelected(t, e, i8) {
    return this.hasSelection ? (i8 -= t.buffer.active.viewportY, this.columnSelectMode ? this.startCol <= this.endCol ? e >= this.startCol && i8 >= this.viewportCappedStartRow && e < this.endCol && i8 <= this.viewportCappedEndRow : e < this.startCol && i8 >= this.viewportCappedStartRow && e >= this.endCol && i8 <= this.viewportCappedEndRow : i8 > this.viewportStartRow && i8 < this.viewportEndRow || this.viewportStartRow === this.viewportEndRow && i8 === this.viewportStartRow && e >= this.startCol && e < this.endCol || this.viewportStartRow < this.viewportEndRow && i8 === this.viewportEndRow && e < this.endCol || this.viewportStartRow < this.viewportEndRow && i8 === this.viewportStartRow && e >= this.startCol) : false;
  }
};
function Yo() {
  return new ms();
}
var _s = "xterm-dom-renderer-owner-", Le = "xterm-rows", jr = "xterm-fg-", jo = "xterm-bg-", ki2 = "xterm-focus", Xr = "xterm-selection", Na = 1, Yt = class extends D2 {
  constructor(e, i8, r8, n, o2, l2, a, u, h2, c, d, _3, p, m2) {
    super();
    this._terminal = e;
    this._document = i8;
    this._element = r8;
    this._screenElement = n;
    this._viewportElement = o2;
    this._helperContainer = l2;
    this._linkifier2 = a;
    this._charSizeService = h2;
    this._optionsService = c;
    this._bufferService = d;
    this._coreService = _3;
    this._coreBrowserService = p;
    this._themeService = m2;
    this._terminalClass = Na++;
    this._rowElements = [];
    this._selectionRenderModel = Yo();
    this.onRequestRedraw = this._register(new v2()).event;
    this._rowContainer = this._document.createElement("div"), this._rowContainer.classList.add(Le), this._rowContainer.style.lineHeight = "normal", this._rowContainer.setAttribute("aria-hidden", "true"), this._refreshRowElements(this._bufferService.cols, this._bufferService.rows), this._selectionContainer = this._document.createElement("div"), this._selectionContainer.classList.add(Xr), this._selectionContainer.setAttribute("aria-hidden", "true"), this.dimensions = Vo(), this._updateDimensions(), this._register(this._optionsService.onOptionChange(() => this._handleOptionsChanged())), this._register(this._themeService.onChangeColors((f) => this._injectCss(f))), this._injectCss(this._themeService.colors), this._rowFactory = u.createInstance(Vt2, document), this._element.classList.add(_s + this._terminalClass), this._screenElement.appendChild(this._rowContainer), this._screenElement.appendChild(this._selectionContainer), this._register(this._linkifier2.onShowLinkUnderline((f) => this._handleLinkHover(f))), this._register(this._linkifier2.onHideLinkUnderline((f) => this._handleLinkLeave(f))), this._register(C3(() => {
      this._element.classList.remove(_s + this._terminalClass), this._rowContainer.remove(), this._selectionContainer.remove(), this._widthCache.dispose(), this._themeStyleElement.remove(), this._dimensionsStyleElement.remove();
    })), this._widthCache = new Yr(this._document, this._helperContainer), this._widthCache.setFont(this._optionsService.rawOptions.fontFamily, this._optionsService.rawOptions.fontSize, this._optionsService.rawOptions.fontWeight, this._optionsService.rawOptions.fontWeightBold), this._setDefaultSpacing();
  }
  _updateDimensions() {
    let e = this._coreBrowserService.dpr;
    this.dimensions.device.char.width = this._charSizeService.width * e, this.dimensions.device.char.height = Math.ceil(this._charSizeService.height * e), this.dimensions.device.cell.width = this.dimensions.device.char.width + Math.round(this._optionsService.rawOptions.letterSpacing), this.dimensions.device.cell.height = Math.floor(this.dimensions.device.char.height * this._optionsService.rawOptions.lineHeight), this.dimensions.device.char.left = 0, this.dimensions.device.char.top = 0, this.dimensions.device.canvas.width = this.dimensions.device.cell.width * this._bufferService.cols, this.dimensions.device.canvas.height = this.dimensions.device.cell.height * this._bufferService.rows, this.dimensions.css.canvas.width = Math.round(this.dimensions.device.canvas.width / e), this.dimensions.css.canvas.height = Math.round(this.dimensions.device.canvas.height / e), this.dimensions.css.cell.width = this.dimensions.css.canvas.width / this._bufferService.cols, this.dimensions.css.cell.height = this.dimensions.css.canvas.height / this._bufferService.rows;
    for (let r8 of this._rowElements) r8.style.width = `${this.dimensions.css.canvas.width}px`, r8.style.height = `${this.dimensions.css.cell.height}px`, r8.style.lineHeight = `${this.dimensions.css.cell.height}px`, r8.style.overflow = "hidden";
    this._dimensionsStyleElement || (this._dimensionsStyleElement = this._document.createElement("style"), this._screenElement.appendChild(this._dimensionsStyleElement));
    let i8 = `${this._terminalSelector} .${Le} span { display: inline-block; height: 100%; vertical-align: top;}`;
    this._dimensionsStyleElement.textContent = i8, this._selectionContainer.style.height = this._viewportElement.style.height, this._screenElement.style.width = `${this.dimensions.css.canvas.width}px`, this._screenElement.style.height = `${this.dimensions.css.canvas.height}px`;
  }
  _injectCss(e) {
    this._themeStyleElement || (this._themeStyleElement = this._document.createElement("style"), this._screenElement.appendChild(this._themeStyleElement));
    let i8 = `${this._terminalSelector} .${Le} { pointer-events: none; color: ${e.foreground.css}; font-family: ${this._optionsService.rawOptions.fontFamily}; font-size: ${this._optionsService.rawOptions.fontSize}px; font-kerning: none; white-space: pre}`;
    i8 += `${this._terminalSelector} .${Le} .xterm-dim { color: ${U.multiplyOpacity(e.foreground, 0.5).css};}`, i8 += `${this._terminalSelector} span:not(.xterm-bold) { font-weight: ${this._optionsService.rawOptions.fontWeight};}${this._terminalSelector} span.xterm-bold { font-weight: ${this._optionsService.rawOptions.fontWeightBold};}${this._terminalSelector} span.xterm-italic { font-style: italic;}`;
    let r8 = `blink_underline_${this._terminalClass}`, n = `blink_bar_${this._terminalClass}`, o2 = `blink_block_${this._terminalClass}`;
    i8 += `@keyframes ${r8} { 50% {  border-bottom-style: hidden; }}`, i8 += `@keyframes ${n} { 50% {  box-shadow: none; }}`, i8 += `@keyframes ${o2} { 0% {  background-color: ${e.cursor.css};  color: ${e.cursorAccent.css}; } 50% {  background-color: inherit;  color: ${e.cursor.css}; }}`, i8 += `${this._terminalSelector} .${Le}.${ki2} .xterm-cursor.xterm-cursor-blink.xterm-cursor-underline { animation: ${r8} 1s step-end infinite;}${this._terminalSelector} .${Le}.${ki2} .xterm-cursor.xterm-cursor-blink.xterm-cursor-bar { animation: ${n} 1s step-end infinite;}${this._terminalSelector} .${Le}.${ki2} .xterm-cursor.xterm-cursor-blink.xterm-cursor-block { animation: ${o2} 1s step-end infinite;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-block { background-color: ${e.cursor.css}; color: ${e.cursorAccent.css};}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-block:not(.xterm-cursor-blink) { background-color: ${e.cursor.css} !important; color: ${e.cursorAccent.css} !important;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-outline { outline: 1px solid ${e.cursor.css}; outline-offset: -1px;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-bar { box-shadow: ${this._optionsService.rawOptions.cursorWidth}px 0 0 ${e.cursor.css} inset;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-underline { border-bottom: 1px ${e.cursor.css}; border-bottom-style: solid; height: calc(100% - 1px);}`, i8 += `${this._terminalSelector} .${Xr} { position: absolute; top: 0; left: 0; z-index: 1; pointer-events: none;}${this._terminalSelector}.focus .${Xr} div { position: absolute; background-color: ${e.selectionBackgroundOpaque.css};}${this._terminalSelector} .${Xr} div { position: absolute; background-color: ${e.selectionInactiveBackgroundOpaque.css};}`;
    for (let [l2, a] of e.ansi.entries()) i8 += `${this._terminalSelector} .${jr}${l2} { color: ${a.css}; }${this._terminalSelector} .${jr}${l2}.xterm-dim { color: ${U.multiplyOpacity(a, 0.5).css}; }${this._terminalSelector} .${jo}${l2} { background-color: ${a.css}; }`;
    i8 += `${this._terminalSelector} .${jr}${257} { color: ${U.opaque(e.background).css}; }${this._terminalSelector} .${jr}${257}.xterm-dim { color: ${U.multiplyOpacity(U.opaque(e.background), 0.5).css}; }${this._terminalSelector} .${jo}${257} { background-color: ${e.foreground.css}; }`, this._themeStyleElement.textContent = i8;
  }
  _setDefaultSpacing() {
    let e = this.dimensions.css.cell.width - this._widthCache.get("W", false, false);
    this._rowContainer.style.letterSpacing = `${e}px`, this._rowFactory.defaultSpacing = e;
  }
  handleDevicePixelRatioChange() {
    this._updateDimensions(), this._widthCache.clear(), this._setDefaultSpacing();
  }
  _refreshRowElements(e, i8) {
    for (let r8 = this._rowElements.length; r8 <= i8; r8++) {
      let n = this._document.createElement("div");
      this._rowContainer.appendChild(n), this._rowElements.push(n);
    }
    for (; this._rowElements.length > i8; ) this._rowContainer.removeChild(this._rowElements.pop());
  }
  handleResize(e, i8) {
    this._refreshRowElements(e, i8), this._updateDimensions(), this.handleSelectionChanged(this._selectionRenderModel.selectionStart, this._selectionRenderModel.selectionEnd, this._selectionRenderModel.columnSelectMode);
  }
  handleCharSizeChanged() {
    this._updateDimensions(), this._widthCache.clear(), this._setDefaultSpacing();
  }
  handleBlur() {
    this._rowContainer.classList.remove(ki2), this.renderRows(0, this._bufferService.rows - 1);
  }
  handleFocus() {
    this._rowContainer.classList.add(ki2), this.renderRows(this._bufferService.buffer.y, this._bufferService.buffer.y);
  }
  handleSelectionChanged(e, i8, r8) {
    if (this._selectionContainer.replaceChildren(), this._rowFactory.handleSelectionChanged(e, i8, r8), this.renderRows(0, this._bufferService.rows - 1), !e || !i8 || (this._selectionRenderModel.update(this._terminal, e, i8, r8), !this._selectionRenderModel.hasSelection)) return;
    let n = this._selectionRenderModel.viewportStartRow, o2 = this._selectionRenderModel.viewportEndRow, l2 = this._selectionRenderModel.viewportCappedStartRow, a = this._selectionRenderModel.viewportCappedEndRow, u = this._document.createDocumentFragment();
    if (r8) {
      let h2 = e[0] > i8[0];
      u.appendChild(this._createSelectionElement(l2, h2 ? i8[0] : e[0], h2 ? e[0] : i8[0], a - l2 + 1));
    } else {
      let h2 = n === l2 ? e[0] : 0, c = l2 === o2 ? i8[0] : this._bufferService.cols;
      u.appendChild(this._createSelectionElement(l2, h2, c));
      let d = a - l2 - 1;
      if (u.appendChild(this._createSelectionElement(l2 + 1, 0, this._bufferService.cols, d)), l2 !== a) {
        let _3 = o2 === a ? i8[0] : this._bufferService.cols;
        u.appendChild(this._createSelectionElement(a, 0, _3));
      }
    }
    this._selectionContainer.appendChild(u);
  }
  _createSelectionElement(e, i8, r8, n = 1) {
    let o2 = this._document.createElement("div"), l2 = i8 * this.dimensions.css.cell.width, a = this.dimensions.css.cell.width * (r8 - i8);
    return l2 + a > this.dimensions.css.canvas.width && (a = this.dimensions.css.canvas.width - l2), o2.style.height = `${n * this.dimensions.css.cell.height}px`, o2.style.top = `${e * this.dimensions.css.cell.height}px`, o2.style.left = `${l2}px`, o2.style.width = `${a}px`, o2;
  }
  handleCursorMove() {
  }
  _handleOptionsChanged() {
    this._updateDimensions(), this._injectCss(this._themeService.colors), this._widthCache.setFont(this._optionsService.rawOptions.fontFamily, this._optionsService.rawOptions.fontSize, this._optionsService.rawOptions.fontWeight, this._optionsService.rawOptions.fontWeightBold), this._setDefaultSpacing();
  }
  clear() {
    for (let e of this._rowElements) e.replaceChildren();
  }
  renderRows(e, i8) {
    let r8 = this._bufferService.buffer, n = r8.ybase + r8.y, o2 = Math.min(r8.x, this._bufferService.cols - 1), l2 = this._coreService.decPrivateModes.cursorBlink ?? this._optionsService.rawOptions.cursorBlink, a = this._coreService.decPrivateModes.cursorStyle ?? this._optionsService.rawOptions.cursorStyle, u = this._optionsService.rawOptions.cursorInactiveStyle;
    for (let h2 = e; h2 <= i8; h2++) {
      let c = h2 + r8.ydisp, d = this._rowElements[h2], _3 = r8.lines.get(c);
      if (!d || !_3) break;
      d.replaceChildren(...this._rowFactory.createRow(_3, c, c === n, a, u, o2, l2, this.dimensions.css.cell.width, this._widthCache, -1, -1));
    }
  }
  get _terminalSelector() {
    return `.${_s}${this._terminalClass}`;
  }
  _handleLinkHover(e) {
    this._setCellUnderline(e.x1, e.x2, e.y1, e.y2, e.cols, true);
  }
  _handleLinkLeave(e) {
    this._setCellUnderline(e.x1, e.x2, e.y1, e.y2, e.cols, false);
  }
  _setCellUnderline(e, i8, r8, n, o2, l2) {
    r8 < 0 && (e = 0), n < 0 && (i8 = 0);
    let a = this._bufferService.rows - 1;
    r8 = Math.max(Math.min(r8, a), 0), n = Math.max(Math.min(n, a), 0), o2 = Math.min(o2, this._bufferService.cols);
    let u = this._bufferService.buffer, h2 = u.ybase + u.y, c = Math.min(u.x, o2 - 1), d = this._optionsService.rawOptions.cursorBlink, _3 = this._optionsService.rawOptions.cursorStyle, p = this._optionsService.rawOptions.cursorInactiveStyle;
    for (let m2 = r8; m2 <= n; ++m2) {
      let f = m2 + u.ydisp, A2 = this._rowElements[m2], R = u.lines.get(f);
      if (!A2 || !R) break;
      A2.replaceChildren(...this._rowFactory.createRow(R, f, f === h2, _3, p, c, d, this.dimensions.css.cell.width, this._widthCache, l2 ? m2 === r8 ? e : 0 : -1, l2 ? (m2 === n ? i8 : o2) - 1 : -1));
    }
  }
};
Yt = M2([S(7, xt2), S(8, nt), S(9, H2), S(10, F2), S(11, ge), S(12, ae), S(13, Re2)], Yt);
var jt2 = class extends D2 {
  constructor(e, i8, r8) {
    super();
    this._optionsService = r8;
    this.width = 0;
    this.height = 0;
    this._onCharSizeChange = this._register(new v2());
    this.onCharSizeChange = this._onCharSizeChange.event;
    try {
      this._measureStrategy = this._register(new vs(this._optionsService));
    } catch {
      this._measureStrategy = this._register(new bs(e, i8, this._optionsService));
    }
    this._register(this._optionsService.onMultipleOptionChange(["fontFamily", "fontSize"], () => this.measure()));
  }
  get hasValidSize() {
    return this.width > 0 && this.height > 0;
  }
  measure() {
    let e = this._measureStrategy.measure();
    (e.width !== this.width || e.height !== this.height) && (this.width = e.width, this.height = e.height, this._onCharSizeChange.fire());
  }
};
jt2 = M2([S(2, H2)], jt2);
var Zr = class extends D2 {
  constructor() {
    super(...arguments);
    this._result = { width: 0, height: 0 };
  }
  _validateAndSet(e, i8) {
    e !== void 0 && e > 0 && i8 !== void 0 && i8 > 0 && (this._result.width = e, this._result.height = i8);
  }
}, bs = class extends Zr {
  constructor(e, i8, r8) {
    super();
    this._document = e;
    this._parentElement = i8;
    this._optionsService = r8;
    this._measureElement = this._document.createElement("span"), this._measureElement.classList.add("xterm-char-measure-element"), this._measureElement.textContent = "W".repeat(32), this._measureElement.setAttribute("aria-hidden", "true"), this._measureElement.style.whiteSpace = "pre", this._measureElement.style.fontKerning = "none", this._parentElement.appendChild(this._measureElement);
  }
  measure() {
    return this._measureElement.style.fontFamily = this._optionsService.rawOptions.fontFamily, this._measureElement.style.fontSize = `${this._optionsService.rawOptions.fontSize}px`, this._validateAndSet(Number(this._measureElement.offsetWidth) / 32, Number(this._measureElement.offsetHeight)), this._result;
  }
}, vs = class extends Zr {
  constructor(e) {
    super();
    this._optionsService = e;
    this._canvas = new OffscreenCanvas(100, 100), this._ctx = this._canvas.getContext("2d");
    let i8 = this._ctx.measureText("W");
    if (!("width" in i8 && "fontBoundingBoxAscent" in i8 && "fontBoundingBoxDescent" in i8)) throw new Error("Required font metrics not supported");
  }
  measure() {
    this._ctx.font = `${this._optionsService.rawOptions.fontSize}px ${this._optionsService.rawOptions.fontFamily}`;
    let e = this._ctx.measureText("W");
    return this._validateAndSet(e.width, e.fontBoundingBoxAscent + e.fontBoundingBoxDescent), this._result;
  }
};
var Jr = class extends D2 {
  constructor(e, i8, r8) {
    super();
    this._textarea = e;
    this._window = i8;
    this.mainDocument = r8;
    this._isFocused = false;
    this._cachedIsFocused = void 0;
    this._screenDprMonitor = this._register(new gs(this._window));
    this._onDprChange = this._register(new v2());
    this.onDprChange = this._onDprChange.event;
    this._onWindowChange = this._register(new v2());
    this.onWindowChange = this._onWindowChange.event;
    this._register(this.onWindowChange((n) => this._screenDprMonitor.setWindow(n))), this._register($.forward(this._screenDprMonitor.onDprChange, this._onDprChange)), this._register(L2(this._textarea, "focus", () => this._isFocused = true)), this._register(L2(this._textarea, "blur", () => this._isFocused = false));
  }
  get window() {
    return this._window;
  }
  set window(e) {
    this._window !== e && (this._window = e, this._onWindowChange.fire(this._window));
  }
  get dpr() {
    return this.window.devicePixelRatio;
  }
  get isFocused() {
    return this._cachedIsFocused === void 0 && (this._cachedIsFocused = this._isFocused && this._textarea.ownerDocument.hasFocus(), queueMicrotask(() => this._cachedIsFocused = void 0)), this._cachedIsFocused;
  }
}, gs = class extends D2 {
  constructor(e) {
    super();
    this._parentWindow = e;
    this._windowResizeListener = this._register(new ye());
    this._onDprChange = this._register(new v2());
    this.onDprChange = this._onDprChange.event;
    this._outerListener = () => this._setDprAndFireIfDiffers(), this._currentDevicePixelRatio = this._parentWindow.devicePixelRatio, this._updateDpr(), this._setWindowResizeListener(), this._register(C3(() => this.clearListener()));
  }
  setWindow(e) {
    this._parentWindow = e, this._setWindowResizeListener(), this._setDprAndFireIfDiffers();
  }
  _setWindowResizeListener() {
    this._windowResizeListener.value = L2(this._parentWindow, "resize", () => this._setDprAndFireIfDiffers());
  }
  _setDprAndFireIfDiffers() {
    this._parentWindow.devicePixelRatio !== this._currentDevicePixelRatio && this._onDprChange.fire(this._parentWindow.devicePixelRatio), this._updateDpr();
  }
  _updateDpr() {
    var _a2;
    this._outerListener && ((_a2 = this._resolutionMediaMatchList) == null ? void 0 : _a2.removeListener(this._outerListener), this._currentDevicePixelRatio = this._parentWindow.devicePixelRatio, this._resolutionMediaMatchList = this._parentWindow.matchMedia(`screen and (resolution: ${this._parentWindow.devicePixelRatio}dppx)`), this._resolutionMediaMatchList.addListener(this._outerListener));
  }
  clearListener() {
    !this._resolutionMediaMatchList || !this._outerListener || (this._resolutionMediaMatchList.removeListener(this._outerListener), this._resolutionMediaMatchList = void 0, this._outerListener = void 0);
  }
};
var Qr = class extends D2 {
  constructor() {
    super();
    this.linkProviders = [];
    this._register(C3(() => this.linkProviders.length = 0));
  }
  registerLinkProvider(e) {
    return this.linkProviders.push(e), { dispose: () => {
      let i8 = this.linkProviders.indexOf(e);
      i8 !== -1 && this.linkProviders.splice(i8, 1);
    } };
  }
};
function Ci2(s15, t, e) {
  let i8 = e.getBoundingClientRect(), r8 = s15.getComputedStyle(e), n = parseInt(r8.getPropertyValue("padding-left")), o2 = parseInt(r8.getPropertyValue("padding-top"));
  return [t.clientX - i8.left - n, t.clientY - i8.top - o2];
}
function Xo(s15, t, e, i8, r8, n, o2, l2, a) {
  if (!n) return;
  let u = Ci2(s15, t, e);
  if (u) return u[0] = Math.ceil((u[0] + (a ? o2 / 2 : 0)) / o2), u[1] = Math.ceil(u[1] / l2), u[0] = Math.min(Math.max(u[0], 1), i8 + (a ? 1 : 0)), u[1] = Math.min(Math.max(u[1], 1), r8), u;
}
var Xt2 = class {
  constructor(t, e) {
    this._renderService = t;
    this._charSizeService = e;
  }
  getCoords(t, e, i8, r8, n) {
    return Xo(window, t, e, i8, r8, this._charSizeService.hasValidSize, this._renderService.dimensions.css.cell.width, this._renderService.dimensions.css.cell.height, n);
  }
  getMouseReportCoords(t, e) {
    let i8 = Ci2(window, t, e);
    if (this._charSizeService.hasValidSize) return i8[0] = Math.min(Math.max(i8[0], 0), this._renderService.dimensions.css.canvas.width - 1), i8[1] = Math.min(Math.max(i8[1], 0), this._renderService.dimensions.css.canvas.height - 1), { col: Math.floor(i8[0] / this._renderService.dimensions.css.cell.width), row: Math.floor(i8[1] / this._renderService.dimensions.css.cell.height), x: Math.floor(i8[0]), y: Math.floor(i8[1]) };
  }
};
Xt2 = M2([S(0, ce), S(1, nt)], Xt2);
var en = class {
  constructor(t, e) {
    this._renderCallback = t;
    this._coreBrowserService = e;
    this._refreshCallbacks = [];
  }
  dispose() {
    this._animationFrame && (this._coreBrowserService.window.cancelAnimationFrame(this._animationFrame), this._animationFrame = void 0);
  }
  addRefreshCallback(t) {
    return this._refreshCallbacks.push(t), this._animationFrame || (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => this._innerRefresh())), this._animationFrame;
  }
  refresh(t, e, i8) {
    this._rowCount = i8, t = t !== void 0 ? t : 0, e = e !== void 0 ? e : this._rowCount - 1, this._rowStart = this._rowStart !== void 0 ? Math.min(this._rowStart, t) : t, this._rowEnd = this._rowEnd !== void 0 ? Math.max(this._rowEnd, e) : e, !this._animationFrame && (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => this._innerRefresh()));
  }
  _innerRefresh() {
    if (this._animationFrame = void 0, this._rowStart === void 0 || this._rowEnd === void 0 || this._rowCount === void 0) {
      this._runRefreshCallbacks();
      return;
    }
    let t = Math.max(this._rowStart, 0), e = Math.min(this._rowEnd, this._rowCount - 1);
    this._rowStart = void 0, this._rowEnd = void 0, this._renderCallback(t, e), this._runRefreshCallbacks();
  }
  _runRefreshCallbacks() {
    for (let t of this._refreshCallbacks) t(0);
    this._refreshCallbacks = [];
  }
};
var tn = {};
Ll(tn, { getSafariVersion: () => Ha, isChromeOS: () => Ts, isFirefox: () => Ss, isIpad: () => Wa, isIphone: () => Ua, isLegacyEdge: () => Fa, isLinux: () => Bi, isMac: () => Zt2, isNode: () => Mi, isSafari: () => Zo, isWindows: () => Es });
var Mi = typeof process < "u" && "title" in process, Pi = Mi ? "node" : navigator.userAgent, Oi = Mi ? "node" : navigator.platform, Ss = Pi.includes("Firefox"), Fa = Pi.includes("Edge"), Zo = /^((?!chrome|android).)*safari/i.test(Pi);
function Ha() {
  if (!Zo) return 0;
  let s15 = Pi.match(/Version\/(\d+)/);
  return s15 === null || s15.length < 2 ? 0 : parseInt(s15[1]);
}
var Zt2 = ["Macintosh", "MacIntel", "MacPPC", "Mac68K"].includes(Oi), Wa = Oi === "iPad", Ua = Oi === "iPhone", Es = ["Windows", "Win16", "Win32", "WinCE"].includes(Oi), Bi = Oi.indexOf("Linux") >= 0, Ts = /\bCrOS\b/.test(Pi);
var rn = class {
  constructor() {
    this._tasks = [];
    this._i = 0;
  }
  enqueue(t) {
    this._tasks.push(t), this._start();
  }
  flush() {
    for (; this._i < this._tasks.length; ) this._tasks[this._i]() || this._i++;
    this.clear();
  }
  clear() {
    this._idleCallback && (this._cancelCallback(this._idleCallback), this._idleCallback = void 0), this._i = 0, this._tasks.length = 0;
  }
  _start() {
    this._idleCallback || (this._idleCallback = this._requestCallback(this._process.bind(this)));
  }
  _process(t) {
    this._idleCallback = void 0;
    let e = 0, i8 = 0, r8 = t.timeRemaining(), n = 0;
    for (; this._i < this._tasks.length; ) {
      if (e = performance.now(), this._tasks[this._i]() || this._i++, e = Math.max(1, performance.now() - e), i8 = Math.max(e, i8), n = t.timeRemaining(), i8 * 1.5 > n) {
        r8 - e < -20 && console.warn(`task queue exceeded allotted deadline by ${Math.abs(Math.round(r8 - e))}ms`), this._start();
        return;
      }
      r8 = n;
    }
    this.clear();
  }
}, Is = class extends rn {
  _requestCallback(t) {
    return setTimeout(() => t(this._createDeadline(16)));
  }
  _cancelCallback(t) {
    clearTimeout(t);
  }
  _createDeadline(t) {
    let e = performance.now() + t;
    return { timeRemaining: () => Math.max(0, e - performance.now()) };
  }
}, ys = class extends rn {
  _requestCallback(t) {
    return requestIdleCallback(t);
  }
  _cancelCallback(t) {
    cancelIdleCallback(t);
  }
}, Jt = !Mi && "requestIdleCallback" in window ? ys : Is, nn = class {
  constructor() {
    this._queue = new Jt();
  }
  set(t) {
    this._queue.clear(), this._queue.enqueue(t);
  }
  flush() {
    this._queue.flush();
  }
};
var Qt = class extends D2 {
  constructor(e, i8, r8, n, o2, l2, a, u, h2) {
    super();
    this._rowCount = e;
    this._optionsService = r8;
    this._charSizeService = n;
    this._coreService = o2;
    this._coreBrowserService = u;
    this._renderer = this._register(new ye());
    this._pausedResizeTask = new nn();
    this._observerDisposable = this._register(new ye());
    this._isPaused = false;
    this._needsFullRefresh = false;
    this._isNextRenderRedrawOnly = true;
    this._needsSelectionRefresh = false;
    this._canvasWidth = 0;
    this._canvasHeight = 0;
    this._selectionState = { start: void 0, end: void 0, columnSelectMode: false };
    this._onDimensionsChange = this._register(new v2());
    this.onDimensionsChange = this._onDimensionsChange.event;
    this._onRenderedViewportChange = this._register(new v2());
    this.onRenderedViewportChange = this._onRenderedViewportChange.event;
    this._onRender = this._register(new v2());
    this.onRender = this._onRender.event;
    this._onRefreshRequest = this._register(new v2());
    this.onRefreshRequest = this._onRefreshRequest.event;
    this._renderDebouncer = new en((c, d) => this._renderRows(c, d), this._coreBrowserService), this._register(this._renderDebouncer), this._syncOutputHandler = new xs(this._coreBrowserService, this._coreService, () => this._fullRefresh()), this._register(C3(() => this._syncOutputHandler.dispose())), this._register(this._coreBrowserService.onDprChange(() => this.handleDevicePixelRatioChange())), this._register(a.onResize(() => this._fullRefresh())), this._register(a.buffers.onBufferActivate(() => {
      var _a2;
      return (_a2 = this._renderer.value) == null ? void 0 : _a2.clear();
    })), this._register(this._optionsService.onOptionChange(() => this._handleOptionsChanged())), this._register(this._charSizeService.onCharSizeChange(() => this.handleCharSizeChanged())), this._register(l2.onDecorationRegistered(() => this._fullRefresh())), this._register(l2.onDecorationRemoved(() => this._fullRefresh())), this._register(this._optionsService.onMultipleOptionChange(["customGlyphs", "drawBoldTextInBrightColors", "letterSpacing", "lineHeight", "fontFamily", "fontSize", "fontWeight", "fontWeightBold", "minimumContrastRatio", "rescaleOverlappingGlyphs"], () => {
      this.clear(), this.handleResize(a.cols, a.rows), this._fullRefresh();
    })), this._register(this._optionsService.onMultipleOptionChange(["cursorBlink", "cursorStyle"], () => this.refreshRows(a.buffer.y, a.buffer.y, true))), this._register(h2.onChangeColors(() => this._fullRefresh())), this._registerIntersectionObserver(this._coreBrowserService.window, i8), this._register(this._coreBrowserService.onWindowChange((c) => this._registerIntersectionObserver(c, i8)));
  }
  get dimensions() {
    return this._renderer.value.dimensions;
  }
  _registerIntersectionObserver(e, i8) {
    if ("IntersectionObserver" in e) {
      let r8 = new e.IntersectionObserver((n) => this._handleIntersectionChange(n[n.length - 1]), { threshold: 0 });
      r8.observe(i8), this._observerDisposable.value = C3(() => r8.disconnect());
    }
  }
  _handleIntersectionChange(e) {
    this._isPaused = e.isIntersecting === void 0 ? e.intersectionRatio === 0 : !e.isIntersecting, !this._isPaused && !this._charSizeService.hasValidSize && this._charSizeService.measure(), !this._isPaused && this._needsFullRefresh && (this._pausedResizeTask.flush(), this.refreshRows(0, this._rowCount - 1), this._needsFullRefresh = false);
  }
  refreshRows(e, i8, r8 = false) {
    if (this._isPaused) {
      this._needsFullRefresh = true;
      return;
    }
    if (this._coreService.decPrivateModes.synchronizedOutput) {
      this._syncOutputHandler.bufferRows(e, i8);
      return;
    }
    let n = this._syncOutputHandler.flush();
    n && (e = Math.min(e, n.start), i8 = Math.max(i8, n.end)), r8 || (this._isNextRenderRedrawOnly = false), this._renderDebouncer.refresh(e, i8, this._rowCount);
  }
  _renderRows(e, i8) {
    if (this._renderer.value) {
      if (this._coreService.decPrivateModes.synchronizedOutput) {
        this._syncOutputHandler.bufferRows(e, i8);
        return;
      }
      e = Math.min(e, this._rowCount - 1), i8 = Math.min(i8, this._rowCount - 1), this._renderer.value.renderRows(e, i8), this._needsSelectionRefresh && (this._renderer.value.handleSelectionChanged(this._selectionState.start, this._selectionState.end, this._selectionState.columnSelectMode), this._needsSelectionRefresh = false), this._isNextRenderRedrawOnly || this._onRenderedViewportChange.fire({ start: e, end: i8 }), this._onRender.fire({ start: e, end: i8 }), this._isNextRenderRedrawOnly = true;
    }
  }
  resize(e, i8) {
    this._rowCount = i8, this._fireOnCanvasResize();
  }
  _handleOptionsChanged() {
    this._renderer.value && (this.refreshRows(0, this._rowCount - 1), this._fireOnCanvasResize());
  }
  _fireOnCanvasResize() {
    this._renderer.value && (this._renderer.value.dimensions.css.canvas.width === this._canvasWidth && this._renderer.value.dimensions.css.canvas.height === this._canvasHeight || this._onDimensionsChange.fire(this._renderer.value.dimensions));
  }
  hasRenderer() {
    return !!this._renderer.value;
  }
  setRenderer(e) {
    this._renderer.value = e, this._renderer.value && (this._renderer.value.onRequestRedraw((i8) => this.refreshRows(i8.start, i8.end, true)), this._needsSelectionRefresh = true, this._fullRefresh());
  }
  addRefreshCallback(e) {
    return this._renderDebouncer.addRefreshCallback(e);
  }
  _fullRefresh() {
    this._isPaused ? this._needsFullRefresh = true : this.refreshRows(0, this._rowCount - 1);
  }
  clearTextureAtlas() {
    var _a2, _b2;
    this._renderer.value && ((_b2 = (_a2 = this._renderer.value).clearTextureAtlas) == null ? void 0 : _b2.call(_a2), this._fullRefresh());
  }
  handleDevicePixelRatioChange() {
    this._charSizeService.measure(), this._renderer.value && (this._renderer.value.handleDevicePixelRatioChange(), this.refreshRows(0, this._rowCount - 1));
  }
  handleResize(e, i8) {
    this._renderer.value && (this._isPaused ? this._pausedResizeTask.set(() => {
      var _a2;
      return (_a2 = this._renderer.value) == null ? void 0 : _a2.handleResize(e, i8);
    }) : this._renderer.value.handleResize(e, i8), this._fullRefresh());
  }
  handleCharSizeChanged() {
    var _a2;
    (_a2 = this._renderer.value) == null ? void 0 : _a2.handleCharSizeChanged();
  }
  handleBlur() {
    var _a2;
    (_a2 = this._renderer.value) == null ? void 0 : _a2.handleBlur();
  }
  handleFocus() {
    var _a2;
    (_a2 = this._renderer.value) == null ? void 0 : _a2.handleFocus();
  }
  handleSelectionChanged(e, i8, r8) {
    var _a2;
    this._selectionState.start = e, this._selectionState.end = i8, this._selectionState.columnSelectMode = r8, (_a2 = this._renderer.value) == null ? void 0 : _a2.handleSelectionChanged(e, i8, r8);
  }
  handleCursorMove() {
    var _a2;
    (_a2 = this._renderer.value) == null ? void 0 : _a2.handleCursorMove();
  }
  clear() {
    var _a2;
    (_a2 = this._renderer.value) == null ? void 0 : _a2.clear();
  }
};
Qt = M2([S(2, H2), S(3, nt), S(4, ge), S(5, Be), S(6, F2), S(7, ae), S(8, Re2)], Qt);
var xs = class {
  constructor(t, e, i8) {
    this._coreBrowserService = t;
    this._coreService = e;
    this._onTimeout = i8;
    this._start = 0;
    this._end = 0;
    this._isBuffering = false;
  }
  bufferRows(t, e) {
    this._isBuffering ? (this._start = Math.min(this._start, t), this._end = Math.max(this._end, e)) : (this._start = t, this._end = e, this._isBuffering = true), this._timeout === void 0 && (this._timeout = this._coreBrowserService.window.setTimeout(() => {
      this._timeout = void 0, this._coreService.decPrivateModes.synchronizedOutput = false, this._onTimeout();
    }, 1e3));
  }
  flush() {
    if (this._timeout !== void 0 && (this._coreBrowserService.window.clearTimeout(this._timeout), this._timeout = void 0), !this._isBuffering) return;
    let t = { start: this._start, end: this._end };
    return this._isBuffering = false, t;
  }
  dispose() {
    this._timeout !== void 0 && (this._coreBrowserService.window.clearTimeout(this._timeout), this._timeout = void 0);
  }
};
function Jo(s15, t, e, i8) {
  let r8 = e.buffer.x, n = e.buffer.y;
  if (!e.buffer.hasScrollback) return Ga(r8, n, s15, t, e, i8) + sn(n, t, e, i8) + $a(r8, n, s15, t, e, i8);
  let o2;
  if (n === t) return o2 = r8 > s15 ? "D" : "C", Fi(Math.abs(r8 - s15), Ni(o2, i8));
  o2 = n > t ? "D" : "C";
  let l2 = Math.abs(n - t), a = za(n > t ? s15 : r8, e) + (l2 - 1) * e.cols + 1 + Ka(n > t ? r8 : s15);
  return Fi(a, Ni(o2, i8));
}
function Ka(s15, t) {
  return s15 - 1;
}
function za(s15, t) {
  return t.cols - s15;
}
function Ga(s15, t, e, i8, r8, n) {
  return sn(t, i8, r8, n).length === 0 ? "" : Fi(el(s15, t, s15, t - gt(t, r8), false, r8).length, Ni("D", n));
}
function sn(s15, t, e, i8) {
  let r8 = s15 - gt(s15, e), n = t - gt(t, e), o2 = Math.abs(r8 - n) - Va(s15, t, e);
  return Fi(o2, Ni(Qo(s15, t), i8));
}
function $a(s15, t, e, i8, r8, n) {
  let o2;
  sn(t, i8, r8, n).length > 0 ? o2 = i8 - gt(i8, r8) : o2 = t;
  let l2 = i8, a = qa(s15, t, e, i8, r8, n);
  return Fi(el(s15, o2, e, l2, a === "C", r8).length, Ni(a, n));
}
function Va(s15, t, e) {
  var _a2;
  let i8 = 0, r8 = s15 - gt(s15, e), n = t - gt(t, e);
  for (let o2 = 0; o2 < Math.abs(r8 - n); o2++) {
    let l2 = Qo(s15, t) === "A" ? -1 : 1;
    ((_a2 = e.buffer.lines.get(r8 + l2 * o2)) == null ? void 0 : _a2.isWrapped) && i8++;
  }
  return i8;
}
function gt(s15, t) {
  let e = 0, i8 = t.buffer.lines.get(s15), r8 = i8 == null ? void 0 : i8.isWrapped;
  for (; r8 && s15 >= 0 && s15 < t.rows; ) e++, i8 = t.buffer.lines.get(--s15), r8 = i8 == null ? void 0 : i8.isWrapped;
  return e;
}
function qa(s15, t, e, i8, r8, n) {
  let o2;
  return sn(e, i8, r8, n).length > 0 ? o2 = i8 - gt(i8, r8) : o2 = t, s15 < e && o2 <= i8 || s15 >= e && o2 < i8 ? "C" : "D";
}
function Qo(s15, t) {
  return s15 > t ? "A" : "B";
}
function el(s15, t, e, i8, r8, n) {
  let o2 = s15, l2 = t, a = "";
  for (; (o2 !== e || l2 !== i8) && l2 >= 0 && l2 < n.buffer.lines.length; ) o2 += r8 ? 1 : -1, r8 && o2 > n.cols - 1 ? (a += n.buffer.translateBufferLineToString(l2, false, s15, o2), o2 = 0, s15 = 0, l2++) : !r8 && o2 < 0 && (a += n.buffer.translateBufferLineToString(l2, false, 0, s15 + 1), o2 = n.cols - 1, s15 = o2, l2--);
  return a + n.buffer.translateBufferLineToString(l2, false, s15, o2);
}
function Ni(s15, t) {
  let e = t ? "O" : "[";
  return b.ESC + e + s15;
}
function Fi(s15, t) {
  s15 = Math.floor(s15);
  let e = "";
  for (let i8 = 0; i8 < s15; i8++) e += t;
  return e;
}
var on = class {
  constructor(t) {
    this._bufferService = t;
    this.isSelectAllActive = false;
    this.selectionStartLength = 0;
  }
  clearSelection() {
    this.selectionStart = void 0, this.selectionEnd = void 0, this.isSelectAllActive = false, this.selectionStartLength = 0;
  }
  get finalSelectionStart() {
    return this.isSelectAllActive ? [0, 0] : !this.selectionEnd || !this.selectionStart ? this.selectionStart : this.areSelectionValuesReversed() ? this.selectionEnd : this.selectionStart;
  }
  get finalSelectionEnd() {
    if (this.isSelectAllActive) return [this._bufferService.cols, this._bufferService.buffer.ybase + this._bufferService.rows - 1];
    if (this.selectionStart) {
      if (!this.selectionEnd || this.areSelectionValuesReversed()) {
        let t = this.selectionStart[0] + this.selectionStartLength;
        return t > this._bufferService.cols ? t % this._bufferService.cols === 0 ? [this._bufferService.cols, this.selectionStart[1] + Math.floor(t / this._bufferService.cols) - 1] : [t % this._bufferService.cols, this.selectionStart[1] + Math.floor(t / this._bufferService.cols)] : [t, this.selectionStart[1]];
      }
      if (this.selectionStartLength && this.selectionEnd[1] === this.selectionStart[1]) {
        let t = this.selectionStart[0] + this.selectionStartLength;
        return t > this._bufferService.cols ? [t % this._bufferService.cols, this.selectionStart[1] + Math.floor(t / this._bufferService.cols)] : [Math.max(t, this.selectionEnd[0]), this.selectionEnd[1]];
      }
      return this.selectionEnd;
    }
  }
  areSelectionValuesReversed() {
    let t = this.selectionStart, e = this.selectionEnd;
    return !t || !e ? false : t[1] > e[1] || t[1] === e[1] && t[0] > e[0];
  }
  handleTrim(t) {
    return this.selectionStart && (this.selectionStart[1] -= t), this.selectionEnd && (this.selectionEnd[1] -= t), this.selectionEnd && this.selectionEnd[1] < 0 ? (this.clearSelection(), true) : (this.selectionStart && this.selectionStart[1] < 0 && (this.selectionStart[1] = 0), false);
  }
};
function ws(s15, t) {
  if (s15.start.y > s15.end.y) throw new Error(`Buffer range end (${s15.end.x}, ${s15.end.y}) cannot be before start (${s15.start.x}, ${s15.start.y})`);
  return t * (s15.end.y - s15.start.y) + (s15.end.x - s15.start.x + 1);
}
var Ds = 50, Ya = 15, ja = 50, Xa = 500, Za = " ", Ja = new RegExp(Za, "g");
var ei = class extends D2 {
  constructor(e, i8, r8, n, o2, l2, a, u, h2) {
    super();
    this._element = e;
    this._screenElement = i8;
    this._linkifier = r8;
    this._bufferService = n;
    this._coreService = o2;
    this._mouseService = l2;
    this._optionsService = a;
    this._renderService = u;
    this._coreBrowserService = h2;
    this._dragScrollAmount = 0;
    this._enabled = true;
    this._workCell = new q();
    this._mouseDownTimeStamp = 0;
    this._oldHasSelection = false;
    this._oldSelectionStart = void 0;
    this._oldSelectionEnd = void 0;
    this._onLinuxMouseSelection = this._register(new v2());
    this.onLinuxMouseSelection = this._onLinuxMouseSelection.event;
    this._onRedrawRequest = this._register(new v2());
    this.onRequestRedraw = this._onRedrawRequest.event;
    this._onSelectionChange = this._register(new v2());
    this.onSelectionChange = this._onSelectionChange.event;
    this._onRequestScrollLines = this._register(new v2());
    this.onRequestScrollLines = this._onRequestScrollLines.event;
    this._mouseMoveListener = (c) => this._handleMouseMove(c), this._mouseUpListener = (c) => this._handleMouseUp(c), this._coreService.onUserInput(() => {
      this.hasSelection && this.clearSelection();
    }), this._trimListener = this._bufferService.buffer.lines.onTrim((c) => this._handleTrim(c)), this._register(this._bufferService.buffers.onBufferActivate((c) => this._handleBufferActivate(c))), this.enable(), this._model = new on(this._bufferService), this._activeSelectionMode = 0, this._register(C3(() => {
      this._removeMouseDownListeners();
    })), this._register(this._bufferService.onResize((c) => {
      c.rowsChanged && this.clearSelection();
    }));
  }
  reset() {
    this.clearSelection();
  }
  disable() {
    this.clearSelection(), this._enabled = false;
  }
  enable() {
    this._enabled = true;
  }
  get selectionStart() {
    return this._model.finalSelectionStart;
  }
  get selectionEnd() {
    return this._model.finalSelectionEnd;
  }
  get hasSelection() {
    let e = this._model.finalSelectionStart, i8 = this._model.finalSelectionEnd;
    return !e || !i8 ? false : e[0] !== i8[0] || e[1] !== i8[1];
  }
  get selectionText() {
    let e = this._model.finalSelectionStart, i8 = this._model.finalSelectionEnd;
    if (!e || !i8) return "";
    let r8 = this._bufferService.buffer, n = [];
    if (this._activeSelectionMode === 3) {
      if (e[0] === i8[0]) return "";
      let l2 = e[0] < i8[0] ? e[0] : i8[0], a = e[0] < i8[0] ? i8[0] : e[0];
      for (let u = e[1]; u <= i8[1]; u++) {
        let h2 = r8.translateBufferLineToString(u, true, l2, a);
        n.push(h2);
      }
    } else {
      let l2 = e[1] === i8[1] ? i8[0] : void 0;
      n.push(r8.translateBufferLineToString(e[1], true, e[0], l2));
      for (let a = e[1] + 1; a <= i8[1] - 1; a++) {
        let u = r8.lines.get(a), h2 = r8.translateBufferLineToString(a, true);
        (u == null ? void 0 : u.isWrapped) ? n[n.length - 1] += h2 : n.push(h2);
      }
      if (e[1] !== i8[1]) {
        let a = r8.lines.get(i8[1]), u = r8.translateBufferLineToString(i8[1], true, 0, i8[0]);
        a && a.isWrapped ? n[n.length - 1] += u : n.push(u);
      }
    }
    return n.map((l2) => l2.replace(Ja, " ")).join(Es ? `\r
` : `
`);
  }
  clearSelection() {
    this._model.clearSelection(), this._removeMouseDownListeners(), this.refresh(), this._onSelectionChange.fire();
  }
  refresh(e) {
    this._refreshAnimationFrame || (this._refreshAnimationFrame = this._coreBrowserService.window.requestAnimationFrame(() => this._refresh())), Bi && e && this.selectionText.length && this._onLinuxMouseSelection.fire(this.selectionText);
  }
  _refresh() {
    this._refreshAnimationFrame = void 0, this._onRedrawRequest.fire({ start: this._model.finalSelectionStart, end: this._model.finalSelectionEnd, columnSelectMode: this._activeSelectionMode === 3 });
  }
  _isClickInSelection(e) {
    let i8 = this._getMouseBufferCoords(e), r8 = this._model.finalSelectionStart, n = this._model.finalSelectionEnd;
    return !r8 || !n || !i8 ? false : this._areCoordsInSelection(i8, r8, n);
  }
  isCellInSelection(e, i8) {
    let r8 = this._model.finalSelectionStart, n = this._model.finalSelectionEnd;
    return !r8 || !n ? false : this._areCoordsInSelection([e, i8], r8, n);
  }
  _areCoordsInSelection(e, i8, r8) {
    return e[1] > i8[1] && e[1] < r8[1] || i8[1] === r8[1] && e[1] === i8[1] && e[0] >= i8[0] && e[0] < r8[0] || i8[1] < r8[1] && e[1] === r8[1] && e[0] < r8[0] || i8[1] < r8[1] && e[1] === i8[1] && e[0] >= i8[0];
  }
  _selectWordAtCursor(e, i8) {
    var _a2, _b2;
    let r8 = (_b2 = (_a2 = this._linkifier.currentLink) == null ? void 0 : _a2.link) == null ? void 0 : _b2.range;
    if (r8) return this._model.selectionStart = [r8.start.x - 1, r8.start.y - 1], this._model.selectionStartLength = ws(r8, this._bufferService.cols), this._model.selectionEnd = void 0, true;
    let n = this._getMouseBufferCoords(e);
    return n ? (this._selectWordAt(n, i8), this._model.selectionEnd = void 0, true) : false;
  }
  selectAll() {
    this._model.isSelectAllActive = true, this.refresh(), this._onSelectionChange.fire();
  }
  selectLines(e, i8) {
    this._model.clearSelection(), e = Math.max(e, 0), i8 = Math.min(i8, this._bufferService.buffer.lines.length - 1), this._model.selectionStart = [0, e], this._model.selectionEnd = [this._bufferService.cols, i8], this.refresh(), this._onSelectionChange.fire();
  }
  _handleTrim(e) {
    this._model.handleTrim(e) && this.refresh();
  }
  _getMouseBufferCoords(e) {
    let i8 = this._mouseService.getCoords(e, this._screenElement, this._bufferService.cols, this._bufferService.rows, true);
    if (i8) return i8[0]--, i8[1]--, i8[1] += this._bufferService.buffer.ydisp, i8;
  }
  _getMouseEventScrollAmount(e) {
    let i8 = Ci2(this._coreBrowserService.window, e, this._screenElement)[1], r8 = this._renderService.dimensions.css.canvas.height;
    return i8 >= 0 && i8 <= r8 ? 0 : (i8 > r8 && (i8 -= r8), i8 = Math.min(Math.max(i8, -Ds), Ds), i8 /= Ds, i8 / Math.abs(i8) + Math.round(i8 * (Ya - 1)));
  }
  shouldForceSelection(e) {
    return Zt2 ? e.altKey && this._optionsService.rawOptions.macOptionClickForcesSelection : e.shiftKey;
  }
  handleMouseDown(e) {
    if (this._mouseDownTimeStamp = e.timeStamp, !(e.button === 2 && this.hasSelection) && e.button === 0) {
      if (!this._enabled) {
        if (!this.shouldForceSelection(e)) return;
        e.stopPropagation();
      }
      e.preventDefault(), this._dragScrollAmount = 0, this._enabled && e.shiftKey ? this._handleIncrementalClick(e) : e.detail === 1 ? this._handleSingleClick(e) : e.detail === 2 ? this._handleDoubleClick(e) : e.detail === 3 && this._handleTripleClick(e), this._addMouseDownListeners(), this.refresh(true);
    }
  }
  _addMouseDownListeners() {
    this._screenElement.ownerDocument && (this._screenElement.ownerDocument.addEventListener("mousemove", this._mouseMoveListener), this._screenElement.ownerDocument.addEventListener("mouseup", this._mouseUpListener)), this._dragScrollIntervalTimer = this._coreBrowserService.window.setInterval(() => this._dragScroll(), ja);
  }
  _removeMouseDownListeners() {
    this._screenElement.ownerDocument && (this._screenElement.ownerDocument.removeEventListener("mousemove", this._mouseMoveListener), this._screenElement.ownerDocument.removeEventListener("mouseup", this._mouseUpListener)), this._coreBrowserService.window.clearInterval(this._dragScrollIntervalTimer), this._dragScrollIntervalTimer = void 0;
  }
  _handleIncrementalClick(e) {
    this._model.selectionStart && (this._model.selectionEnd = this._getMouseBufferCoords(e));
  }
  _handleSingleClick(e) {
    if (this._model.selectionStartLength = 0, this._model.isSelectAllActive = false, this._activeSelectionMode = this.shouldColumnSelect(e) ? 3 : 0, this._model.selectionStart = this._getMouseBufferCoords(e), !this._model.selectionStart) return;
    this._model.selectionEnd = void 0;
    let i8 = this._bufferService.buffer.lines.get(this._model.selectionStart[1]);
    i8 && i8.length !== this._model.selectionStart[0] && i8.hasWidth(this._model.selectionStart[0]) === 0 && this._model.selectionStart[0]++;
  }
  _handleDoubleClick(e) {
    this._selectWordAtCursor(e, true) && (this._activeSelectionMode = 1);
  }
  _handleTripleClick(e) {
    let i8 = this._getMouseBufferCoords(e);
    i8 && (this._activeSelectionMode = 2, this._selectLineAt(i8[1]));
  }
  shouldColumnSelect(e) {
    return e.altKey && !(Zt2 && this._optionsService.rawOptions.macOptionClickForcesSelection);
  }
  _handleMouseMove(e) {
    if (e.stopImmediatePropagation(), !this._model.selectionStart) return;
    let i8 = this._model.selectionEnd ? [this._model.selectionEnd[0], this._model.selectionEnd[1]] : null;
    if (this._model.selectionEnd = this._getMouseBufferCoords(e), !this._model.selectionEnd) {
      this.refresh(true);
      return;
    }
    this._activeSelectionMode === 2 ? this._model.selectionEnd[1] < this._model.selectionStart[1] ? this._model.selectionEnd[0] = 0 : this._model.selectionEnd[0] = this._bufferService.cols : this._activeSelectionMode === 1 && this._selectToWordAt(this._model.selectionEnd), this._dragScrollAmount = this._getMouseEventScrollAmount(e), this._activeSelectionMode !== 3 && (this._dragScrollAmount > 0 ? this._model.selectionEnd[0] = this._bufferService.cols : this._dragScrollAmount < 0 && (this._model.selectionEnd[0] = 0));
    let r8 = this._bufferService.buffer;
    if (this._model.selectionEnd[1] < r8.lines.length) {
      let n = r8.lines.get(this._model.selectionEnd[1]);
      n && n.hasWidth(this._model.selectionEnd[0]) === 0 && this._model.selectionEnd[0] < this._bufferService.cols && this._model.selectionEnd[0]++;
    }
    (!i8 || i8[0] !== this._model.selectionEnd[0] || i8[1] !== this._model.selectionEnd[1]) && this.refresh(true);
  }
  _dragScroll() {
    if (!(!this._model.selectionEnd || !this._model.selectionStart) && this._dragScrollAmount) {
      this._onRequestScrollLines.fire({ amount: this._dragScrollAmount, suppressScrollEvent: false });
      let e = this._bufferService.buffer;
      this._dragScrollAmount > 0 ? (this._activeSelectionMode !== 3 && (this._model.selectionEnd[0] = this._bufferService.cols), this._model.selectionEnd[1] = Math.min(e.ydisp + this._bufferService.rows, e.lines.length - 1)) : (this._activeSelectionMode !== 3 && (this._model.selectionEnd[0] = 0), this._model.selectionEnd[1] = e.ydisp), this.refresh();
    }
  }
  _handleMouseUp(e) {
    let i8 = e.timeStamp - this._mouseDownTimeStamp;
    if (this._removeMouseDownListeners(), this.selectionText.length <= 1 && i8 < Xa && e.altKey && this._optionsService.rawOptions.altClickMovesCursor) {
      if (this._bufferService.buffer.ybase === this._bufferService.buffer.ydisp) {
        let r8 = this._mouseService.getCoords(e, this._element, this._bufferService.cols, this._bufferService.rows, false);
        if (r8 && r8[0] !== void 0 && r8[1] !== void 0) {
          let n = Jo(r8[0] - 1, r8[1] - 1, this._bufferService, this._coreService.decPrivateModes.applicationCursorKeys);
          this._coreService.triggerDataEvent(n, true);
        }
      }
    } else this._fireEventIfSelectionChanged();
  }
  _fireEventIfSelectionChanged() {
    let e = this._model.finalSelectionStart, i8 = this._model.finalSelectionEnd, r8 = !!e && !!i8 && (e[0] !== i8[0] || e[1] !== i8[1]);
    if (!r8) {
      this._oldHasSelection && this._fireOnSelectionChange(e, i8, r8);
      return;
    }
    !e || !i8 || (!this._oldSelectionStart || !this._oldSelectionEnd || e[0] !== this._oldSelectionStart[0] || e[1] !== this._oldSelectionStart[1] || i8[0] !== this._oldSelectionEnd[0] || i8[1] !== this._oldSelectionEnd[1]) && this._fireOnSelectionChange(e, i8, r8);
  }
  _fireOnSelectionChange(e, i8, r8) {
    this._oldSelectionStart = e, this._oldSelectionEnd = i8, this._oldHasSelection = r8, this._onSelectionChange.fire();
  }
  _handleBufferActivate(e) {
    this.clearSelection(), this._trimListener.dispose(), this._trimListener = e.activeBuffer.lines.onTrim((i8) => this._handleTrim(i8));
  }
  _convertViewportColToCharacterIndex(e, i8) {
    let r8 = i8;
    for (let n = 0; i8 >= n; n++) {
      let o2 = e.loadCell(n, this._workCell).getChars().length;
      this._workCell.getWidth() === 0 ? r8-- : o2 > 1 && i8 !== n && (r8 += o2 - 1);
    }
    return r8;
  }
  setSelection(e, i8, r8) {
    this._model.clearSelection(), this._removeMouseDownListeners(), this._model.selectionStart = [e, i8], this._model.selectionStartLength = r8, this.refresh(), this._fireEventIfSelectionChanged();
  }
  rightClickSelect(e) {
    this._isClickInSelection(e) || (this._selectWordAtCursor(e, false) && this.refresh(true), this._fireEventIfSelectionChanged());
  }
  _getWordAt(e, i8, r8 = true, n = true) {
    if (e[0] >= this._bufferService.cols) return;
    let o2 = this._bufferService.buffer, l2 = o2.lines.get(e[1]);
    if (!l2) return;
    let a = o2.translateBufferLineToString(e[1], false), u = this._convertViewportColToCharacterIndex(l2, e[0]), h2 = u, c = e[0] - u, d = 0, _3 = 0, p = 0, m2 = 0;
    if (a.charAt(u) === " ") {
      for (; u > 0 && a.charAt(u - 1) === " "; ) u--;
      for (; h2 < a.length && a.charAt(h2 + 1) === " "; ) h2++;
    } else {
      let R = e[0], O2 = e[0];
      l2.getWidth(R) === 0 && (d++, R--), l2.getWidth(O2) === 2 && (_3++, O2++);
      let I2 = l2.getString(O2).length;
      for (I2 > 1 && (m2 += I2 - 1, h2 += I2 - 1); R > 0 && u > 0 && !this._isCharWordSeparator(l2.loadCell(R - 1, this._workCell)); ) {
        l2.loadCell(R - 1, this._workCell);
        let k3 = this._workCell.getChars().length;
        this._workCell.getWidth() === 0 ? (d++, R--) : k3 > 1 && (p += k3 - 1, u -= k3 - 1), u--, R--;
      }
      for (; O2 < l2.length && h2 + 1 < a.length && !this._isCharWordSeparator(l2.loadCell(O2 + 1, this._workCell)); ) {
        l2.loadCell(O2 + 1, this._workCell);
        let k3 = this._workCell.getChars().length;
        this._workCell.getWidth() === 2 ? (_3++, O2++) : k3 > 1 && (m2 += k3 - 1, h2 += k3 - 1), h2++, O2++;
      }
    }
    h2++;
    let f = u + c - d + p, A2 = Math.min(this._bufferService.cols, h2 - u + d + _3 - p - m2);
    if (!(!i8 && a.slice(u, h2).trim() === "")) {
      if (r8 && f === 0 && l2.getCodePoint(0) !== 32) {
        let R = o2.lines.get(e[1] - 1);
        if (R && l2.isWrapped && R.getCodePoint(this._bufferService.cols - 1) !== 32) {
          let O2 = this._getWordAt([this._bufferService.cols - 1, e[1] - 1], false, true, false);
          if (O2) {
            let I2 = this._bufferService.cols - O2.start;
            f -= I2, A2 += I2;
          }
        }
      }
      if (n && f + A2 === this._bufferService.cols && l2.getCodePoint(this._bufferService.cols - 1) !== 32) {
        let R = o2.lines.get(e[1] + 1);
        if ((R == null ? void 0 : R.isWrapped) && R.getCodePoint(0) !== 32) {
          let O2 = this._getWordAt([0, e[1] + 1], false, false, true);
          O2 && (A2 += O2.length);
        }
      }
      return { start: f, length: A2 };
    }
  }
  _selectWordAt(e, i8) {
    let r8 = this._getWordAt(e, i8);
    if (r8) {
      for (; r8.start < 0; ) r8.start += this._bufferService.cols, e[1]--;
      this._model.selectionStart = [r8.start, e[1]], this._model.selectionStartLength = r8.length;
    }
  }
  _selectToWordAt(e) {
    let i8 = this._getWordAt(e, true);
    if (i8) {
      let r8 = e[1];
      for (; i8.start < 0; ) i8.start += this._bufferService.cols, r8--;
      if (!this._model.areSelectionValuesReversed()) for (; i8.start + i8.length > this._bufferService.cols; ) i8.length -= this._bufferService.cols, r8++;
      this._model.selectionEnd = [this._model.areSelectionValuesReversed() ? i8.start : i8.start + i8.length, r8];
    }
  }
  _isCharWordSeparator(e) {
    return e.getWidth() === 0 ? false : this._optionsService.rawOptions.wordSeparator.indexOf(e.getChars()) >= 0;
  }
  _selectLineAt(e) {
    let i8 = this._bufferService.buffer.getWrappedRangeForLine(e), r8 = { start: { x: 0, y: i8.first }, end: { x: this._bufferService.cols - 1, y: i8.last } };
    this._model.selectionStart = [0, i8.first], this._model.selectionEnd = void 0, this._model.selectionStartLength = ws(r8, this._bufferService.cols);
  }
};
ei = M2([S(3, F2), S(4, ge), S(5, Dt), S(6, H2), S(7, ce), S(8, ae)], ei);
var Hi = class {
  constructor() {
    this._data = {};
  }
  set(t, e, i8) {
    this._data[t] || (this._data[t] = {}), this._data[t][e] = i8;
  }
  get(t, e) {
    return this._data[t] ? this._data[t][e] : void 0;
  }
  clear() {
    this._data = {};
  }
};
var Wi2 = class {
  constructor() {
    this._color = new Hi();
    this._css = new Hi();
  }
  setCss(t, e, i8) {
    this._css.set(t, e, i8);
  }
  getCss(t, e) {
    return this._css.get(t, e);
  }
  setColor(t, e, i8) {
    this._color.set(t, e, i8);
  }
  getColor(t, e) {
    return this._color.get(t, e);
  }
  clear() {
    this._color.clear(), this._css.clear();
  }
};
var re = Object.freeze((() => {
  let s15 = [z.toColor("#2e3436"), z.toColor("#cc0000"), z.toColor("#4e9a06"), z.toColor("#c4a000"), z.toColor("#3465a4"), z.toColor("#75507b"), z.toColor("#06989a"), z.toColor("#d3d7cf"), z.toColor("#555753"), z.toColor("#ef2929"), z.toColor("#8ae234"), z.toColor("#fce94f"), z.toColor("#729fcf"), z.toColor("#ad7fa8"), z.toColor("#34e2e2"), z.toColor("#eeeeec")], t = [0, 95, 135, 175, 215, 255];
  for (let e = 0; e < 216; e++) {
    let i8 = t[e / 36 % 6 | 0], r8 = t[e / 6 % 6 | 0], n = t[e % 6];
    s15.push({ css: j.toCss(i8, r8, n), rgba: j.toRgba(i8, r8, n) });
  }
  for (let e = 0; e < 24; e++) {
    let i8 = 8 + e * 10;
    s15.push({ css: j.toCss(i8, i8, i8), rgba: j.toRgba(i8, i8, i8) });
  }
  return s15;
})());
var St = z.toColor("#ffffff"), Ki = z.toColor("#000000"), tl = z.toColor("#ffffff"), il = Ki, Ui = { css: "rgba(255, 255, 255, 0.3)", rgba: 4294967117 }, Qa = St, ti = class extends D2 {
  constructor(e) {
    super();
    this._optionsService = e;
    this._contrastCache = new Wi2();
    this._halfContrastCache = new Wi2();
    this._onChangeColors = this._register(new v2());
    this.onChangeColors = this._onChangeColors.event;
    this._colors = { foreground: St, background: Ki, cursor: tl, cursorAccent: il, selectionForeground: void 0, selectionBackgroundTransparent: Ui, selectionBackgroundOpaque: U.blend(Ki, Ui), selectionInactiveBackgroundTransparent: Ui, selectionInactiveBackgroundOpaque: U.blend(Ki, Ui), scrollbarSliderBackground: U.opacity(St, 0.2), scrollbarSliderHoverBackground: U.opacity(St, 0.4), scrollbarSliderActiveBackground: U.opacity(St, 0.5), overviewRulerBorder: St, ansi: re.slice(), contrastCache: this._contrastCache, halfContrastCache: this._halfContrastCache }, this._updateRestoreColors(), this._setTheme(this._optionsService.rawOptions.theme), this._register(this._optionsService.onSpecificOptionChange("minimumContrastRatio", () => this._contrastCache.clear())), this._register(this._optionsService.onSpecificOptionChange("theme", () => this._setTheme(this._optionsService.rawOptions.theme)));
  }
  get colors() {
    return this._colors;
  }
  _setTheme(e = {}) {
    let i8 = this._colors;
    if (i8.foreground = K(e.foreground, St), i8.background = K(e.background, Ki), i8.cursor = U.blend(i8.background, K(e.cursor, tl)), i8.cursorAccent = U.blend(i8.background, K(e.cursorAccent, il)), i8.selectionBackgroundTransparent = K(e.selectionBackground, Ui), i8.selectionBackgroundOpaque = U.blend(i8.background, i8.selectionBackgroundTransparent), i8.selectionInactiveBackgroundTransparent = K(e.selectionInactiveBackground, i8.selectionBackgroundTransparent), i8.selectionInactiveBackgroundOpaque = U.blend(i8.background, i8.selectionInactiveBackgroundTransparent), i8.selectionForeground = e.selectionForeground ? K(e.selectionForeground, ps) : void 0, i8.selectionForeground === ps && (i8.selectionForeground = void 0), U.isOpaque(i8.selectionBackgroundTransparent) && (i8.selectionBackgroundTransparent = U.opacity(i8.selectionBackgroundTransparent, 0.3)), U.isOpaque(i8.selectionInactiveBackgroundTransparent) && (i8.selectionInactiveBackgroundTransparent = U.opacity(i8.selectionInactiveBackgroundTransparent, 0.3)), i8.scrollbarSliderBackground = K(e.scrollbarSliderBackground, U.opacity(i8.foreground, 0.2)), i8.scrollbarSliderHoverBackground = K(e.scrollbarSliderHoverBackground, U.opacity(i8.foreground, 0.4)), i8.scrollbarSliderActiveBackground = K(e.scrollbarSliderActiveBackground, U.opacity(i8.foreground, 0.5)), i8.overviewRulerBorder = K(e.overviewRulerBorder, Qa), i8.ansi = re.slice(), i8.ansi[0] = K(e.black, re[0]), i8.ansi[1] = K(e.red, re[1]), i8.ansi[2] = K(e.green, re[2]), i8.ansi[3] = K(e.yellow, re[3]), i8.ansi[4] = K(e.blue, re[4]), i8.ansi[5] = K(e.magenta, re[5]), i8.ansi[6] = K(e.cyan, re[6]), i8.ansi[7] = K(e.white, re[7]), i8.ansi[8] = K(e.brightBlack, re[8]), i8.ansi[9] = K(e.brightRed, re[9]), i8.ansi[10] = K(e.brightGreen, re[10]), i8.ansi[11] = K(e.brightYellow, re[11]), i8.ansi[12] = K(e.brightBlue, re[12]), i8.ansi[13] = K(e.brightMagenta, re[13]), i8.ansi[14] = K(e.brightCyan, re[14]), i8.ansi[15] = K(e.brightWhite, re[15]), e.extendedAnsi) {
      let r8 = Math.min(i8.ansi.length - 16, e.extendedAnsi.length);
      for (let n = 0; n < r8; n++) i8.ansi[n + 16] = K(e.extendedAnsi[n], re[n + 16]);
    }
    this._contrastCache.clear(), this._halfContrastCache.clear(), this._updateRestoreColors(), this._onChangeColors.fire(this.colors);
  }
  restoreColor(e) {
    this._restoreColor(e), this._onChangeColors.fire(this.colors);
  }
  _restoreColor(e) {
    if (e === void 0) {
      for (let i8 = 0; i8 < this._restoreColors.ansi.length; ++i8) this._colors.ansi[i8] = this._restoreColors.ansi[i8];
      return;
    }
    switch (e) {
      case 256:
        this._colors.foreground = this._restoreColors.foreground;
        break;
      case 257:
        this._colors.background = this._restoreColors.background;
        break;
      case 258:
        this._colors.cursor = this._restoreColors.cursor;
        break;
      default:
        this._colors.ansi[e] = this._restoreColors.ansi[e];
    }
  }
  modifyColors(e) {
    e(this._colors), this._onChangeColors.fire(this.colors);
  }
  _updateRestoreColors() {
    this._restoreColors = { foreground: this._colors.foreground, background: this._colors.background, cursor: this._colors.cursor, ansi: this._colors.ansi.slice() };
  }
};
ti = M2([S(0, H2)], ti);
function K(s15, t) {
  if (s15 !== void 0) try {
    return z.toColor(s15);
  } catch {
  }
  return t;
}
var Rs = class {
  constructor(...t) {
    this._entries = /* @__PURE__ */ new Map();
    for (let [e, i8] of t) this.set(e, i8);
  }
  set(t, e) {
    let i8 = this._entries.get(t);
    return this._entries.set(t, e), i8;
  }
  forEach(t) {
    for (let [e, i8] of this._entries.entries()) t(e, i8);
  }
  has(t) {
    return this._entries.has(t);
  }
  get(t) {
    return this._entries.get(t);
  }
}, ln = class {
  constructor() {
    this._services = new Rs();
    this._services.set(xt2, this);
  }
  setService(t, e) {
    this._services.set(t, e);
  }
  getService(t) {
    return this._services.get(t);
  }
  createInstance(t, ...e) {
    let i8 = Xs(t).sort((o2, l2) => o2.index - l2.index), r8 = [];
    for (let o2 of i8) {
      let l2 = this._services.get(o2.id);
      if (!l2) throw new Error(`[createInstance] ${t.name} depends on UNKNOWN service ${o2.id._id}.`);
      r8.push(l2);
    }
    let n = i8.length > 0 ? i8[0].index : e.length;
    if (e.length !== n) throw new Error(`[createInstance] First service dependency of ${t.name} at position ${n + 1} conflicts with ${e.length} static arguments`);
    return new t(...e, ...r8);
  }
};
var ec = { trace: 0, debug: 1, info: 2, warn: 3, error: 4, off: 5 }, tc = "xterm.js: ", ii = class extends D2 {
  constructor(e) {
    super();
    this._optionsService = e;
    this._logLevel = 5;
    this._updateLogLevel(), this._register(this._optionsService.onSpecificOptionChange("logLevel", () => this._updateLogLevel()));
  }
  get logLevel() {
    return this._logLevel;
  }
  _updateLogLevel() {
    this._logLevel = ec[this._optionsService.rawOptions.logLevel];
  }
  _evalLazyOptionalParams(e) {
    for (let i8 = 0; i8 < e.length; i8++) typeof e[i8] == "function" && (e[i8] = e[i8]());
  }
  _log(e, i8, r8) {
    this._evalLazyOptionalParams(r8), e.call(console, (this._optionsService.options.logger ? "" : tc) + i8, ...r8);
  }
  trace(e, ...i8) {
    var _a2;
    this._logLevel <= 0 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.trace.bind(this._optionsService.options.logger)) ?? console.log, e, i8);
  }
  debug(e, ...i8) {
    var _a2;
    this._logLevel <= 1 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.debug.bind(this._optionsService.options.logger)) ?? console.log, e, i8);
  }
  info(e, ...i8) {
    var _a2;
    this._logLevel <= 2 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.info.bind(this._optionsService.options.logger)) ?? console.info, e, i8);
  }
  warn(e, ...i8) {
    var _a2;
    this._logLevel <= 3 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.warn.bind(this._optionsService.options.logger)) ?? console.warn, e, i8);
  }
  error(e, ...i8) {
    var _a2;
    this._logLevel <= 4 && this._log(((_a2 = this._optionsService.options.logger) == null ? void 0 : _a2.error.bind(this._optionsService.options.logger)) ?? console.error, e, i8);
  }
};
ii = M2([S(0, H2)], ii);
var zi = class extends D2 {
  constructor(e) {
    super();
    this._maxLength = e;
    this.onDeleteEmitter = this._register(new v2());
    this.onDelete = this.onDeleteEmitter.event;
    this.onInsertEmitter = this._register(new v2());
    this.onInsert = this.onInsertEmitter.event;
    this.onTrimEmitter = this._register(new v2());
    this.onTrim = this.onTrimEmitter.event;
    this._array = new Array(this._maxLength), this._startIndex = 0, this._length = 0;
  }
  get maxLength() {
    return this._maxLength;
  }
  set maxLength(e) {
    if (this._maxLength === e) return;
    let i8 = new Array(e);
    for (let r8 = 0; r8 < Math.min(e, this.length); r8++) i8[r8] = this._array[this._getCyclicIndex(r8)];
    this._array = i8, this._maxLength = e, this._startIndex = 0;
  }
  get length() {
    return this._length;
  }
  set length(e) {
    if (e > this._length) for (let i8 = this._length; i8 < e; i8++) this._array[i8] = void 0;
    this._length = e;
  }
  get(e) {
    return this._array[this._getCyclicIndex(e)];
  }
  set(e, i8) {
    this._array[this._getCyclicIndex(e)] = i8;
  }
  push(e) {
    this._array[this._getCyclicIndex(this._length)] = e, this._length === this._maxLength ? (this._startIndex = ++this._startIndex % this._maxLength, this.onTrimEmitter.fire(1)) : this._length++;
  }
  recycle() {
    if (this._length !== this._maxLength) throw new Error("Can only recycle when the buffer is full");
    return this._startIndex = ++this._startIndex % this._maxLength, this.onTrimEmitter.fire(1), this._array[this._getCyclicIndex(this._length - 1)];
  }
  get isFull() {
    return this._length === this._maxLength;
  }
  pop() {
    return this._array[this._getCyclicIndex(this._length-- - 1)];
  }
  splice(e, i8, ...r8) {
    if (i8) {
      for (let n = e; n < this._length - i8; n++) this._array[this._getCyclicIndex(n)] = this._array[this._getCyclicIndex(n + i8)];
      this._length -= i8, this.onDeleteEmitter.fire({ index: e, amount: i8 });
    }
    for (let n = this._length - 1; n >= e; n--) this._array[this._getCyclicIndex(n + r8.length)] = this._array[this._getCyclicIndex(n)];
    for (let n = 0; n < r8.length; n++) this._array[this._getCyclicIndex(e + n)] = r8[n];
    if (r8.length && this.onInsertEmitter.fire({ index: e, amount: r8.length }), this._length + r8.length > this._maxLength) {
      let n = this._length + r8.length - this._maxLength;
      this._startIndex += n, this._length = this._maxLength, this.onTrimEmitter.fire(n);
    } else this._length += r8.length;
  }
  trimStart(e) {
    e > this._length && (e = this._length), this._startIndex += e, this._length -= e, this.onTrimEmitter.fire(e);
  }
  shiftElements(e, i8, r8) {
    if (!(i8 <= 0)) {
      if (e < 0 || e >= this._length) throw new Error("start argument out of range");
      if (e + r8 < 0) throw new Error("Cannot shift elements in list beyond index 0");
      if (r8 > 0) {
        for (let o2 = i8 - 1; o2 >= 0; o2--) this.set(e + o2 + r8, this.get(e + o2));
        let n = e + i8 + r8 - this._length;
        if (n > 0) for (this._length += n; this._length > this._maxLength; ) this._length--, this._startIndex++, this.onTrimEmitter.fire(1);
      } else for (let n = 0; n < i8; n++) this.set(e + n + r8, this.get(e + n));
    }
  }
  _getCyclicIndex(e) {
    return (this._startIndex + e) % this._maxLength;
  }
};
var B3 = 3;
var X = Object.freeze(new De3()), an = 0, Ls = 2, Ze = class s12 {
  constructor(t, e, i8 = false) {
    this.isWrapped = i8;
    this._combined = {};
    this._extendedAttrs = {};
    this._data = new Uint32Array(t * B3);
    let r8 = e || q.fromCharData([0, ir, 1, 0]);
    for (let n = 0; n < t; ++n) this.setCell(n, r8);
    this.length = t;
  }
  get(t) {
    let e = this._data[t * B3 + 0], i8 = e & 2097151;
    return [this._data[t * B3 + 1], e & 2097152 ? this._combined[t] : i8 ? Ce(i8) : "", e >> 22, e & 2097152 ? this._combined[t].charCodeAt(this._combined[t].length - 1) : i8];
  }
  set(t, e) {
    this._data[t * B3 + 1] = e[0], e[1].length > 1 ? (this._combined[t] = e[1], this._data[t * B3 + 0] = t | 2097152 | e[2] << 22) : this._data[t * B3 + 0] = e[1].charCodeAt(0) | e[2] << 22;
  }
  getWidth(t) {
    return this._data[t * B3 + 0] >> 22;
  }
  hasWidth(t) {
    return this._data[t * B3 + 0] & 12582912;
  }
  getFg(t) {
    return this._data[t * B3 + 1];
  }
  getBg(t) {
    return this._data[t * B3 + 2];
  }
  hasContent(t) {
    return this._data[t * B3 + 0] & 4194303;
  }
  getCodePoint(t) {
    let e = this._data[t * B3 + 0];
    return e & 2097152 ? this._combined[t].charCodeAt(this._combined[t].length - 1) : e & 2097151;
  }
  isCombined(t) {
    return this._data[t * B3 + 0] & 2097152;
  }
  getString(t) {
    let e = this._data[t * B3 + 0];
    return e & 2097152 ? this._combined[t] : e & 2097151 ? Ce(e & 2097151) : "";
  }
  isProtected(t) {
    return this._data[t * B3 + 2] & 536870912;
  }
  loadCell(t, e) {
    return an = t * B3, e.content = this._data[an + 0], e.fg = this._data[an + 1], e.bg = this._data[an + 2], e.content & 2097152 && (e.combinedData = this._combined[t]), e.bg & 268435456 && (e.extended = this._extendedAttrs[t]), e;
  }
  setCell(t, e) {
    e.content & 2097152 && (this._combined[t] = e.combinedData), e.bg & 268435456 && (this._extendedAttrs[t] = e.extended), this._data[t * B3 + 0] = e.content, this._data[t * B3 + 1] = e.fg, this._data[t * B3 + 2] = e.bg;
  }
  setCellFromCodepoint(t, e, i8, r8) {
    r8.bg & 268435456 && (this._extendedAttrs[t] = r8.extended), this._data[t * B3 + 0] = e | i8 << 22, this._data[t * B3 + 1] = r8.fg, this._data[t * B3 + 2] = r8.bg;
  }
  addCodepointToCell(t, e, i8) {
    let r8 = this._data[t * B3 + 0];
    r8 & 2097152 ? this._combined[t] += Ce(e) : r8 & 2097151 ? (this._combined[t] = Ce(r8 & 2097151) + Ce(e), r8 &= -2097152, r8 |= 2097152) : r8 = e | 1 << 22, i8 && (r8 &= -12582913, r8 |= i8 << 22), this._data[t * B3 + 0] = r8;
  }
  insertCells(t, e, i8) {
    if (t %= this.length, t && this.getWidth(t - 1) === 2 && this.setCellFromCodepoint(t - 1, 0, 1, i8), e < this.length - t) {
      let r8 = new q();
      for (let n = this.length - t - e - 1; n >= 0; --n) this.setCell(t + e + n, this.loadCell(t + n, r8));
      for (let n = 0; n < e; ++n) this.setCell(t + n, i8);
    } else for (let r8 = t; r8 < this.length; ++r8) this.setCell(r8, i8);
    this.getWidth(this.length - 1) === 2 && this.setCellFromCodepoint(this.length - 1, 0, 1, i8);
  }
  deleteCells(t, e, i8) {
    if (t %= this.length, e < this.length - t) {
      let r8 = new q();
      for (let n = 0; n < this.length - t - e; ++n) this.setCell(t + n, this.loadCell(t + e + n, r8));
      for (let n = this.length - e; n < this.length; ++n) this.setCell(n, i8);
    } else for (let r8 = t; r8 < this.length; ++r8) this.setCell(r8, i8);
    t && this.getWidth(t - 1) === 2 && this.setCellFromCodepoint(t - 1, 0, 1, i8), this.getWidth(t) === 0 && !this.hasContent(t) && this.setCellFromCodepoint(t, 0, 1, i8);
  }
  replaceCells(t, e, i8, r8 = false) {
    if (r8) {
      for (t && this.getWidth(t - 1) === 2 && !this.isProtected(t - 1) && this.setCellFromCodepoint(t - 1, 0, 1, i8), e < this.length && this.getWidth(e - 1) === 2 && !this.isProtected(e) && this.setCellFromCodepoint(e, 0, 1, i8); t < e && t < this.length; ) this.isProtected(t) || this.setCell(t, i8), t++;
      return;
    }
    for (t && this.getWidth(t - 1) === 2 && this.setCellFromCodepoint(t - 1, 0, 1, i8), e < this.length && this.getWidth(e - 1) === 2 && this.setCellFromCodepoint(e, 0, 1, i8); t < e && t < this.length; ) this.setCell(t++, i8);
  }
  resize(t, e) {
    if (t === this.length) return this._data.length * 4 * Ls < this._data.buffer.byteLength;
    let i8 = t * B3;
    if (t > this.length) {
      if (this._data.buffer.byteLength >= i8 * 4) this._data = new Uint32Array(this._data.buffer, 0, i8);
      else {
        let r8 = new Uint32Array(i8);
        r8.set(this._data), this._data = r8;
      }
      for (let r8 = this.length; r8 < t; ++r8) this.setCell(r8, e);
    } else {
      this._data = this._data.subarray(0, i8);
      let r8 = Object.keys(this._combined);
      for (let o2 = 0; o2 < r8.length; o2++) {
        let l2 = parseInt(r8[o2], 10);
        l2 >= t && delete this._combined[l2];
      }
      let n = Object.keys(this._extendedAttrs);
      for (let o2 = 0; o2 < n.length; o2++) {
        let l2 = parseInt(n[o2], 10);
        l2 >= t && delete this._extendedAttrs[l2];
      }
    }
    return this.length = t, i8 * 4 * Ls < this._data.buffer.byteLength;
  }
  cleanupMemory() {
    if (this._data.length * 4 * Ls < this._data.buffer.byteLength) {
      let t = new Uint32Array(this._data.length);
      return t.set(this._data), this._data = t, 1;
    }
    return 0;
  }
  fill(t, e = false) {
    if (e) {
      for (let i8 = 0; i8 < this.length; ++i8) this.isProtected(i8) || this.setCell(i8, t);
      return;
    }
    this._combined = {}, this._extendedAttrs = {};
    for (let i8 = 0; i8 < this.length; ++i8) this.setCell(i8, t);
  }
  copyFrom(t) {
    this.length !== t.length ? this._data = new Uint32Array(t._data) : this._data.set(t._data), this.length = t.length, this._combined = {};
    for (let e in t._combined) this._combined[e] = t._combined[e];
    this._extendedAttrs = {};
    for (let e in t._extendedAttrs) this._extendedAttrs[e] = t._extendedAttrs[e];
    this.isWrapped = t.isWrapped;
  }
  clone() {
    let t = new s12(0);
    t._data = new Uint32Array(this._data), t.length = this.length;
    for (let e in this._combined) t._combined[e] = this._combined[e];
    for (let e in this._extendedAttrs) t._extendedAttrs[e] = this._extendedAttrs[e];
    return t.isWrapped = this.isWrapped, t;
  }
  getTrimmedLength() {
    for (let t = this.length - 1; t >= 0; --t) if (this._data[t * B3 + 0] & 4194303) return t + (this._data[t * B3 + 0] >> 22);
    return 0;
  }
  getNoBgTrimmedLength() {
    for (let t = this.length - 1; t >= 0; --t) if (this._data[t * B3 + 0] & 4194303 || this._data[t * B3 + 2] & 50331648) return t + (this._data[t * B3 + 0] >> 22);
    return 0;
  }
  copyCellsFrom(t, e, i8, r8, n) {
    let o2 = t._data;
    if (n) for (let a = r8 - 1; a >= 0; a--) {
      for (let u = 0; u < B3; u++) this._data[(i8 + a) * B3 + u] = o2[(e + a) * B3 + u];
      o2[(e + a) * B3 + 2] & 268435456 && (this._extendedAttrs[i8 + a] = t._extendedAttrs[e + a]);
    }
    else for (let a = 0; a < r8; a++) {
      for (let u = 0; u < B3; u++) this._data[(i8 + a) * B3 + u] = o2[(e + a) * B3 + u];
      o2[(e + a) * B3 + 2] & 268435456 && (this._extendedAttrs[i8 + a] = t._extendedAttrs[e + a]);
    }
    let l2 = Object.keys(t._combined);
    for (let a = 0; a < l2.length; a++) {
      let u = parseInt(l2[a], 10);
      u >= e && (this._combined[u - e + i8] = t._combined[u]);
    }
  }
  translateToString(t, e, i8, r8) {
    e = e ?? 0, i8 = i8 ?? this.length, t && (i8 = Math.min(i8, this.getTrimmedLength())), r8 && (r8.length = 0);
    let n = "";
    for (; e < i8; ) {
      let o2 = this._data[e * B3 + 0], l2 = o2 & 2097151, a = o2 & 2097152 ? this._combined[e] : l2 ? Ce(l2) : we2;
      if (n += a, r8) for (let u = 0; u < a.length; ++u) r8.push(e);
      e += o2 >> 22 || 1;
    }
    return r8 && r8.push(e), n;
  }
};
function sl(s15, t, e, i8, r8, n) {
  let o2 = [];
  for (let l2 = 0; l2 < s15.length - 1; l2++) {
    let a = l2, u = s15.get(++a);
    if (!u.isWrapped) continue;
    let h2 = [s15.get(l2)];
    for (; a < s15.length && u.isWrapped; ) h2.push(u), u = s15.get(++a);
    if (!n && i8 >= l2 && i8 < a) {
      l2 += h2.length - 1;
      continue;
    }
    let c = 0, d = ri(h2, c, t), _3 = 1, p = 0;
    for (; _3 < h2.length; ) {
      let f = ri(h2, _3, t), A2 = f - p, R = e - d, O2 = Math.min(A2, R);
      h2[c].copyCellsFrom(h2[_3], p, d, O2, false), d += O2, d === e && (c++, d = 0), p += O2, p === f && (_3++, p = 0), d === 0 && c !== 0 && h2[c - 1].getWidth(e - 1) === 2 && (h2[c].copyCellsFrom(h2[c - 1], e - 1, d++, 1, false), h2[c - 1].setCell(e - 1, r8));
    }
    h2[c].replaceCells(d, e, r8);
    let m2 = 0;
    for (let f = h2.length - 1; f > 0 && (f > c || h2[f].getTrimmedLength() === 0); f--) m2++;
    m2 > 0 && (o2.push(l2 + h2.length - m2), o2.push(m2)), l2 += h2.length - 1;
  }
  return o2;
}
function ol(s15, t) {
  let e = [], i8 = 0, r8 = t[i8], n = 0;
  for (let o2 = 0; o2 < s15.length; o2++) if (r8 === o2) {
    let l2 = t[++i8];
    s15.onDeleteEmitter.fire({ index: o2 - n, amount: l2 }), o2 += l2 - 1, n += l2, r8 = t[++i8];
  } else e.push(o2);
  return { layout: e, countRemoved: n };
}
function ll(s15, t) {
  let e = [];
  for (let i8 = 0; i8 < t.length; i8++) e.push(s15.get(t[i8]));
  for (let i8 = 0; i8 < e.length; i8++) s15.set(i8, e[i8]);
  s15.length = t.length;
}
function al(s15, t, e) {
  let i8 = [], r8 = s15.map((a, u) => ri(s15, u, t)).reduce((a, u) => a + u), n = 0, o2 = 0, l2 = 0;
  for (; l2 < r8; ) {
    if (r8 - l2 < e) {
      i8.push(r8 - l2);
      break;
    }
    n += e;
    let a = ri(s15, o2, t);
    n > a && (n -= a, o2++);
    let u = s15[o2].getWidth(n - 1) === 2;
    u && n--;
    let h2 = u ? e - 1 : e;
    i8.push(h2), l2 += h2;
  }
  return i8;
}
function ri(s15, t, e) {
  if (t === s15.length - 1) return s15[t].getTrimmedLength();
  let i8 = !s15[t].hasContent(e - 1) && s15[t].getWidth(e - 1) === 1, r8 = s15[t + 1].getWidth(0) === 2;
  return i8 && r8 ? e - 1 : e;
}
var un = class un2 {
  constructor(t) {
    this.line = t;
    this.isDisposed = false;
    this._disposables = [];
    this._id = un2._nextId++;
    this._onDispose = this.register(new v2());
    this.onDispose = this._onDispose.event;
  }
  get id() {
    return this._id;
  }
  dispose() {
    this.isDisposed || (this.isDisposed = true, this.line = -1, this._onDispose.fire(), Ne2(this._disposables), this._disposables.length = 0);
  }
  register(t) {
    return this._disposables.push(t), t;
  }
};
un._nextId = 1;
var cn = un;
var ne = {}, Je = ne.B;
ne[0] = { "`": "◆", a: "▒", b: "␉", c: "␌", d: "␍", e: "␊", f: "°", g: "±", h: "␤", i: "␋", j: "┘", k: "┐", l: "┌", m: "└", n: "┼", o: "⎺", p: "⎻", q: "─", r: "⎼", s: "⎽", t: "├", u: "┤", v: "┴", w: "┬", x: "│", y: "≤", z: "≥", "{": "π", "|": "≠", "}": "£", "~": "·" };
ne.A = { "#": "£" };
ne.B = void 0;
ne[4] = { "#": "£", "@": "¾", "[": "ij", "\\": "½", "]": "|", "{": "¨", "|": "f", "}": "¼", "~": "´" };
ne.C = ne[5] = { "[": "Ä", "\\": "Ö", "]": "Å", "^": "Ü", "`": "é", "{": "ä", "|": "ö", "}": "å", "~": "ü" };
ne.R = { "#": "£", "@": "à", "[": "°", "\\": "ç", "]": "§", "{": "é", "|": "ù", "}": "è", "~": "¨" };
ne.Q = { "@": "à", "[": "â", "\\": "ç", "]": "ê", "^": "î", "`": "ô", "{": "é", "|": "ù", "}": "è", "~": "û" };
ne.K = { "@": "§", "[": "Ä", "\\": "Ö", "]": "Ü", "{": "ä", "|": "ö", "}": "ü", "~": "ß" };
ne.Y = { "#": "£", "@": "§", "[": "°", "\\": "ç", "]": "é", "`": "ù", "{": "à", "|": "ò", "}": "è", "~": "ì" };
ne.E = ne[6] = { "@": "Ä", "[": "Æ", "\\": "Ø", "]": "Å", "^": "Ü", "`": "ä", "{": "æ", "|": "ø", "}": "å", "~": "ü" };
ne.Z = { "#": "£", "@": "§", "[": "¡", "\\": "Ñ", "]": "¿", "{": "°", "|": "ñ", "}": "ç" };
ne.H = ne[7] = { "@": "É", "[": "Ä", "\\": "Ö", "]": "Å", "^": "Ü", "`": "é", "{": "ä", "|": "ö", "}": "å", "~": "ü" };
ne["="] = { "#": "ù", "@": "à", "[": "é", "\\": "ç", "]": "ê", "^": "î", _: "è", "`": "ô", "{": "ä", "|": "ö", "}": "ü", "~": "û" };
var cl = 4294967295, $i = class {
  constructor(t, e, i8) {
    this._hasScrollback = t;
    this._optionsService = e;
    this._bufferService = i8;
    this.ydisp = 0;
    this.ybase = 0;
    this.y = 0;
    this.x = 0;
    this.tabs = {};
    this.savedY = 0;
    this.savedX = 0;
    this.savedCurAttrData = X.clone();
    this.savedCharset = Je;
    this.markers = [];
    this._nullCell = q.fromCharData([0, ir, 1, 0]);
    this._whitespaceCell = q.fromCharData([0, we2, 1, 32]);
    this._isClearing = false;
    this._memoryCleanupQueue = new Jt();
    this._memoryCleanupPosition = 0;
    this._cols = this._bufferService.cols, this._rows = this._bufferService.rows, this.lines = new zi(this._getCorrectBufferLength(this._rows)), this.scrollTop = 0, this.scrollBottom = this._rows - 1, this.setupTabStops();
  }
  getNullCell(t) {
    return t ? (this._nullCell.fg = t.fg, this._nullCell.bg = t.bg, this._nullCell.extended = t.extended) : (this._nullCell.fg = 0, this._nullCell.bg = 0, this._nullCell.extended = new rt()), this._nullCell;
  }
  getWhitespaceCell(t) {
    return t ? (this._whitespaceCell.fg = t.fg, this._whitespaceCell.bg = t.bg, this._whitespaceCell.extended = t.extended) : (this._whitespaceCell.fg = 0, this._whitespaceCell.bg = 0, this._whitespaceCell.extended = new rt()), this._whitespaceCell;
  }
  getBlankLine(t, e) {
    return new Ze(this._bufferService.cols, this.getNullCell(t), e);
  }
  get hasScrollback() {
    return this._hasScrollback && this.lines.maxLength > this._rows;
  }
  get isCursorInViewport() {
    let e = this.ybase + this.y - this.ydisp;
    return e >= 0 && e < this._rows;
  }
  _getCorrectBufferLength(t) {
    if (!this._hasScrollback) return t;
    let e = t + this._optionsService.rawOptions.scrollback;
    return e > cl ? cl : e;
  }
  fillViewportRows(t) {
    if (this.lines.length === 0) {
      t === void 0 && (t = X);
      let e = this._rows;
      for (; e--; ) this.lines.push(this.getBlankLine(t));
    }
  }
  clear() {
    this.ydisp = 0, this.ybase = 0, this.y = 0, this.x = 0, this.lines = new zi(this._getCorrectBufferLength(this._rows)), this.scrollTop = 0, this.scrollBottom = this._rows - 1, this.setupTabStops();
  }
  resize(t, e) {
    let i8 = this.getNullCell(X), r8 = 0, n = this._getCorrectBufferLength(e);
    if (n > this.lines.maxLength && (this.lines.maxLength = n), this.lines.length > 0) {
      if (this._cols < t) for (let l2 = 0; l2 < this.lines.length; l2++) r8 += +this.lines.get(l2).resize(t, i8);
      let o2 = 0;
      if (this._rows < e) for (let l2 = this._rows; l2 < e; l2++) this.lines.length < e + this.ybase && (this._optionsService.rawOptions.windowsMode || this._optionsService.rawOptions.windowsPty.backend !== void 0 || this._optionsService.rawOptions.windowsPty.buildNumber !== void 0 ? this.lines.push(new Ze(t, i8)) : this.ybase > 0 && this.lines.length <= this.ybase + this.y + o2 + 1 ? (this.ybase--, o2++, this.ydisp > 0 && this.ydisp--) : this.lines.push(new Ze(t, i8)));
      else for (let l2 = this._rows; l2 > e; l2--) this.lines.length > e + this.ybase && (this.lines.length > this.ybase + this.y + 1 ? this.lines.pop() : (this.ybase++, this.ydisp++));
      if (n < this.lines.maxLength) {
        let l2 = this.lines.length - n;
        l2 > 0 && (this.lines.trimStart(l2), this.ybase = Math.max(this.ybase - l2, 0), this.ydisp = Math.max(this.ydisp - l2, 0), this.savedY = Math.max(this.savedY - l2, 0)), this.lines.maxLength = n;
      }
      this.x = Math.min(this.x, t - 1), this.y = Math.min(this.y, e - 1), o2 && (this.y += o2), this.savedX = Math.min(this.savedX, t - 1), this.scrollTop = 0;
    }
    if (this.scrollBottom = e - 1, this._isReflowEnabled && (this._reflow(t, e), this._cols > t)) for (let o2 = 0; o2 < this.lines.length; o2++) r8 += +this.lines.get(o2).resize(t, i8);
    this._cols = t, this._rows = e, this._memoryCleanupQueue.clear(), r8 > 0.1 * this.lines.length && (this._memoryCleanupPosition = 0, this._memoryCleanupQueue.enqueue(() => this._batchedMemoryCleanup()));
  }
  _batchedMemoryCleanup() {
    let t = true;
    this._memoryCleanupPosition >= this.lines.length && (this._memoryCleanupPosition = 0, t = false);
    let e = 0;
    for (; this._memoryCleanupPosition < this.lines.length; ) if (e += this.lines.get(this._memoryCleanupPosition++).cleanupMemory(), e > 100) return true;
    return t;
  }
  get _isReflowEnabled() {
    let t = this._optionsService.rawOptions.windowsPty;
    return t && t.buildNumber ? this._hasScrollback && t.backend === "conpty" && t.buildNumber >= 21376 : this._hasScrollback && !this._optionsService.rawOptions.windowsMode;
  }
  _reflow(t, e) {
    this._cols !== t && (t > this._cols ? this._reflowLarger(t, e) : this._reflowSmaller(t, e));
  }
  _reflowLarger(t, e) {
    let i8 = this._optionsService.rawOptions.reflowCursorLine, r8 = sl(this.lines, this._cols, t, this.ybase + this.y, this.getNullCell(X), i8);
    if (r8.length > 0) {
      let n = ol(this.lines, r8);
      ll(this.lines, n.layout), this._reflowLargerAdjustViewport(t, e, n.countRemoved);
    }
  }
  _reflowLargerAdjustViewport(t, e, i8) {
    let r8 = this.getNullCell(X), n = i8;
    for (; n-- > 0; ) this.ybase === 0 ? (this.y > 0 && this.y--, this.lines.length < e && this.lines.push(new Ze(t, r8))) : (this.ydisp === this.ybase && this.ydisp--, this.ybase--);
    this.savedY = Math.max(this.savedY - i8, 0);
  }
  _reflowSmaller(t, e) {
    let i8 = this._optionsService.rawOptions.reflowCursorLine, r8 = this.getNullCell(X), n = [], o2 = 0;
    for (let l2 = this.lines.length - 1; l2 >= 0; l2--) {
      let a = this.lines.get(l2);
      if (!a || !a.isWrapped && a.getTrimmedLength() <= t) continue;
      let u = [a];
      for (; a.isWrapped && l2 > 0; ) a = this.lines.get(--l2), u.unshift(a);
      if (!i8) {
        let I2 = this.ybase + this.y;
        if (I2 >= l2 && I2 < l2 + u.length) continue;
      }
      let h2 = u[u.length - 1].getTrimmedLength(), c = al(u, this._cols, t), d = c.length - u.length, _3;
      this.ybase === 0 && this.y !== this.lines.length - 1 ? _3 = Math.max(0, this.y - this.lines.maxLength + d) : _3 = Math.max(0, this.lines.length - this.lines.maxLength + d);
      let p = [];
      for (let I2 = 0; I2 < d; I2++) {
        let k3 = this.getBlankLine(X, true);
        p.push(k3);
      }
      p.length > 0 && (n.push({ start: l2 + u.length + o2, newLines: p }), o2 += p.length), u.push(...p);
      let m2 = c.length - 1, f = c[m2];
      f === 0 && (m2--, f = c[m2]);
      let A2 = u.length - d - 1, R = h2;
      for (; A2 >= 0; ) {
        let I2 = Math.min(R, f);
        if (u[m2] === void 0) break;
        if (u[m2].copyCellsFrom(u[A2], R - I2, f - I2, I2, true), f -= I2, f === 0 && (m2--, f = c[m2]), R -= I2, R === 0) {
          A2--;
          let k3 = Math.max(A2, 0);
          R = ri(u, k3, this._cols);
        }
      }
      for (let I2 = 0; I2 < u.length; I2++) c[I2] < t && u[I2].setCell(c[I2], r8);
      let O2 = d - _3;
      for (; O2-- > 0; ) this.ybase === 0 ? this.y < e - 1 ? (this.y++, this.lines.pop()) : (this.ybase++, this.ydisp++) : this.ybase < Math.min(this.lines.maxLength, this.lines.length + o2) - e && (this.ybase === this.ydisp && this.ydisp++, this.ybase++);
      this.savedY = Math.min(this.savedY + d, this.ybase + e - 1);
    }
    if (n.length > 0) {
      let l2 = [], a = [];
      for (let f = 0; f < this.lines.length; f++) a.push(this.lines.get(f));
      let u = this.lines.length, h2 = u - 1, c = 0, d = n[c];
      this.lines.length = Math.min(this.lines.maxLength, this.lines.length + o2);
      let _3 = 0;
      for (let f = Math.min(this.lines.maxLength - 1, u + o2 - 1); f >= 0; f--) if (d && d.start > h2 + _3) {
        for (let A2 = d.newLines.length - 1; A2 >= 0; A2--) this.lines.set(f--, d.newLines[A2]);
        f++, l2.push({ index: h2 + 1, amount: d.newLines.length }), _3 += d.newLines.length, d = n[++c];
      } else this.lines.set(f, a[h2--]);
      let p = 0;
      for (let f = l2.length - 1; f >= 0; f--) l2[f].index += p, this.lines.onInsertEmitter.fire(l2[f]), p += l2[f].amount;
      let m2 = Math.max(0, u + o2 - this.lines.maxLength);
      m2 > 0 && this.lines.onTrimEmitter.fire(m2);
    }
  }
  translateBufferLineToString(t, e, i8 = 0, r8) {
    let n = this.lines.get(t);
    return n ? n.translateToString(e, i8, r8) : "";
  }
  getWrappedRangeForLine(t) {
    let e = t, i8 = t;
    for (; e > 0 && this.lines.get(e).isWrapped; ) e--;
    for (; i8 + 1 < this.lines.length && this.lines.get(i8 + 1).isWrapped; ) i8++;
    return { first: e, last: i8 };
  }
  setupTabStops(t) {
    for (t != null ? this.tabs[t] || (t = this.prevStop(t)) : (this.tabs = {}, t = 0); t < this._cols; t += this._optionsService.rawOptions.tabStopWidth) this.tabs[t] = true;
  }
  prevStop(t) {
    for (t == null && (t = this.x); !this.tabs[--t] && t > 0; ) ;
    return t >= this._cols ? this._cols - 1 : t < 0 ? 0 : t;
  }
  nextStop(t) {
    for (t == null && (t = this.x); !this.tabs[++t] && t < this._cols; ) ;
    return t >= this._cols ? this._cols - 1 : t < 0 ? 0 : t;
  }
  clearMarkers(t) {
    this._isClearing = true;
    for (let e = 0; e < this.markers.length; e++) this.markers[e].line === t && (this.markers[e].dispose(), this.markers.splice(e--, 1));
    this._isClearing = false;
  }
  clearAllMarkers() {
    this._isClearing = true;
    for (let t = 0; t < this.markers.length; t++) this.markers[t].dispose();
    this.markers.length = 0, this._isClearing = false;
  }
  addMarker(t) {
    let e = new cn(t);
    return this.markers.push(e), e.register(this.lines.onTrim((i8) => {
      e.line -= i8, e.line < 0 && e.dispose();
    })), e.register(this.lines.onInsert((i8) => {
      e.line >= i8.index && (e.line += i8.amount);
    })), e.register(this.lines.onDelete((i8) => {
      e.line >= i8.index && e.line < i8.index + i8.amount && e.dispose(), e.line > i8.index && (e.line -= i8.amount);
    })), e.register(e.onDispose(() => this._removeMarker(e))), e;
  }
  _removeMarker(t) {
    this._isClearing || this.markers.splice(this.markers.indexOf(t), 1);
  }
};
var hn = class extends D2 {
  constructor(e, i8) {
    super();
    this._optionsService = e;
    this._bufferService = i8;
    this._onBufferActivate = this._register(new v2());
    this.onBufferActivate = this._onBufferActivate.event;
    this.reset(), this._register(this._optionsService.onSpecificOptionChange("scrollback", () => this.resize(this._bufferService.cols, this._bufferService.rows))), this._register(this._optionsService.onSpecificOptionChange("tabStopWidth", () => this.setupTabStops()));
  }
  reset() {
    this._normal = new $i(true, this._optionsService, this._bufferService), this._normal.fillViewportRows(), this._alt = new $i(false, this._optionsService, this._bufferService), this._activeBuffer = this._normal, this._onBufferActivate.fire({ activeBuffer: this._normal, inactiveBuffer: this._alt }), this.setupTabStops();
  }
  get alt() {
    return this._alt;
  }
  get active() {
    return this._activeBuffer;
  }
  get normal() {
    return this._normal;
  }
  activateNormalBuffer() {
    this._activeBuffer !== this._normal && (this._normal.x = this._alt.x, this._normal.y = this._alt.y, this._alt.clearAllMarkers(), this._alt.clear(), this._activeBuffer = this._normal, this._onBufferActivate.fire({ activeBuffer: this._normal, inactiveBuffer: this._alt }));
  }
  activateAltBuffer(e) {
    this._activeBuffer !== this._alt && (this._alt.fillViewportRows(e), this._alt.x = this._normal.x, this._alt.y = this._normal.y, this._activeBuffer = this._alt, this._onBufferActivate.fire({ activeBuffer: this._alt, inactiveBuffer: this._normal }));
  }
  resize(e, i8) {
    this._normal.resize(e, i8), this._alt.resize(e, i8), this.setupTabStops(e);
  }
  setupTabStops(e) {
    this._normal.setupTabStops(e), this._alt.setupTabStops(e);
  }
};
var ks = 2, Cs = 1, ni = class extends D2 {
  constructor(e) {
    super();
    this.isUserScrolling = false;
    this._onResize = this._register(new v2());
    this.onResize = this._onResize.event;
    this._onScroll = this._register(new v2());
    this.onScroll = this._onScroll.event;
    this.cols = Math.max(e.rawOptions.cols || 0, ks), this.rows = Math.max(e.rawOptions.rows || 0, Cs), this.buffers = this._register(new hn(e, this)), this._register(this.buffers.onBufferActivate((i8) => {
      this._onScroll.fire(i8.activeBuffer.ydisp);
    }));
  }
  get buffer() {
    return this.buffers.active;
  }
  resize(e, i8) {
    let r8 = this.cols !== e, n = this.rows !== i8;
    this.cols = e, this.rows = i8, this.buffers.resize(e, i8), this._onResize.fire({ cols: e, rows: i8, colsChanged: r8, rowsChanged: n });
  }
  reset() {
    this.buffers.reset(), this.isUserScrolling = false;
  }
  scroll(e, i8 = false) {
    let r8 = this.buffer, n;
    n = this._cachedBlankLine, (!n || n.length !== this.cols || n.getFg(0) !== e.fg || n.getBg(0) !== e.bg) && (n = r8.getBlankLine(e, i8), this._cachedBlankLine = n), n.isWrapped = i8;
    let o2 = r8.ybase + r8.scrollTop, l2 = r8.ybase + r8.scrollBottom;
    if (r8.scrollTop === 0) {
      let a = r8.lines.isFull;
      l2 === r8.lines.length - 1 ? a ? r8.lines.recycle().copyFrom(n) : r8.lines.push(n.clone()) : r8.lines.splice(l2 + 1, 0, n.clone()), a ? this.isUserScrolling && (r8.ydisp = Math.max(r8.ydisp - 1, 0)) : (r8.ybase++, this.isUserScrolling || r8.ydisp++);
    } else {
      let a = l2 - o2 + 1;
      r8.lines.shiftElements(o2 + 1, a - 1, -1), r8.lines.set(l2, n.clone());
    }
    this.isUserScrolling || (r8.ydisp = r8.ybase), this._onScroll.fire(r8.ydisp);
  }
  scrollLines(e, i8) {
    let r8 = this.buffer;
    if (e < 0) {
      if (r8.ydisp === 0) return;
      this.isUserScrolling = true;
    } else e + r8.ydisp >= r8.ybase && (this.isUserScrolling = false);
    let n = r8.ydisp;
    r8.ydisp = Math.max(Math.min(r8.ydisp + e, r8.ybase), 0), n !== r8.ydisp && (i8 || this._onScroll.fire(r8.ydisp));
  }
};
ni = M2([S(0, H2)], ni);
var si = { cols: 80, rows: 24, cursorBlink: false, cursorStyle: "block", cursorWidth: 1, cursorInactiveStyle: "outline", customGlyphs: true, drawBoldTextInBrightColors: true, documentOverride: null, fastScrollModifier: "alt", fastScrollSensitivity: 5, fontFamily: "monospace", fontSize: 15, fontWeight: "normal", fontWeightBold: "bold", ignoreBracketedPasteMode: false, lineHeight: 1, letterSpacing: 0, linkHandler: null, logLevel: "info", logger: null, scrollback: 1e3, scrollOnEraseInDisplay: false, scrollOnUserInput: true, scrollSensitivity: 1, screenReaderMode: false, smoothScrollDuration: 0, macOptionIsMeta: false, macOptionClickForcesSelection: false, minimumContrastRatio: 1, disableStdin: false, allowProposedApi: false, allowTransparency: false, tabStopWidth: 8, theme: {}, reflowCursorLine: false, rescaleOverlappingGlyphs: false, rightClickSelectsWord: Zt2, windowOptions: {}, windowsMode: false, windowsPty: {}, wordSeparator: " ()[]{}',\"`", altClickMovesCursor: true, convertEol: false, termName: "xterm", cancelEvents: false, overviewRuler: {} }, nc = ["normal", "bold", "100", "200", "300", "400", "500", "600", "700", "800", "900"], dn = class extends D2 {
  constructor(e) {
    super();
    this._onOptionChange = this._register(new v2());
    this.onOptionChange = this._onOptionChange.event;
    let i8 = { ...si };
    for (let r8 in e) if (r8 in i8) try {
      let n = e[r8];
      i8[r8] = this._sanitizeAndValidateOption(r8, n);
    } catch (n) {
      console.error(n);
    }
    this.rawOptions = i8, this.options = { ...i8 }, this._setupOptions(), this._register(C3(() => {
      this.rawOptions.linkHandler = null, this.rawOptions.documentOverride = null;
    }));
  }
  onSpecificOptionChange(e, i8) {
    return this.onOptionChange((r8) => {
      r8 === e && i8(this.rawOptions[e]);
    });
  }
  onMultipleOptionChange(e, i8) {
    return this.onOptionChange((r8) => {
      e.indexOf(r8) !== -1 && i8();
    });
  }
  _setupOptions() {
    let e = (r8) => {
      if (!(r8 in si)) throw new Error(`No option with key "${r8}"`);
      return this.rawOptions[r8];
    }, i8 = (r8, n) => {
      if (!(r8 in si)) throw new Error(`No option with key "${r8}"`);
      n = this._sanitizeAndValidateOption(r8, n), this.rawOptions[r8] !== n && (this.rawOptions[r8] = n, this._onOptionChange.fire(r8));
    };
    for (let r8 in this.rawOptions) {
      let n = { get: e.bind(this, r8), set: i8.bind(this, r8) };
      Object.defineProperty(this.options, r8, n);
    }
  }
  _sanitizeAndValidateOption(e, i8) {
    switch (e) {
      case "cursorStyle":
        if (i8 || (i8 = si[e]), !sc(i8)) throw new Error(`"${i8}" is not a valid value for ${e}`);
        break;
      case "wordSeparator":
        i8 || (i8 = si[e]);
        break;
      case "fontWeight":
      case "fontWeightBold":
        if (typeof i8 == "number" && 1 <= i8 && i8 <= 1e3) break;
        i8 = nc.includes(i8) ? i8 : si[e];
        break;
      case "cursorWidth":
        i8 = Math.floor(i8);
      case "lineHeight":
      case "tabStopWidth":
        if (i8 < 1) throw new Error(`${e} cannot be less than 1, value: ${i8}`);
        break;
      case "minimumContrastRatio":
        i8 = Math.max(1, Math.min(21, Math.round(i8 * 10) / 10));
        break;
      case "scrollback":
        if (i8 = Math.min(i8, 4294967295), i8 < 0) throw new Error(`${e} cannot be less than 0, value: ${i8}`);
        break;
      case "fastScrollSensitivity":
      case "scrollSensitivity":
        if (i8 <= 0) throw new Error(`${e} cannot be less than or equal to 0, value: ${i8}`);
        break;
      case "rows":
      case "cols":
        if (!i8 && i8 !== 0) throw new Error(`${e} must be numeric, value: ${i8}`);
        break;
      case "windowsPty":
        i8 = i8 ?? {};
        break;
    }
    return i8;
  }
};
function sc(s15) {
  return s15 === "block" || s15 === "underline" || s15 === "bar";
}
function oi(s15, t = 5) {
  if (typeof s15 != "object") return s15;
  let e = Array.isArray(s15) ? [] : {};
  for (let i8 in s15) e[i8] = t <= 1 ? s15[i8] : s15[i8] && oi(s15[i8], t - 1);
  return e;
}
var ul = Object.freeze({ insertMode: false }), hl = Object.freeze({ applicationCursorKeys: false, applicationKeypad: false, bracketedPasteMode: false, cursorBlink: void 0, cursorStyle: void 0, origin: false, reverseWraparound: false, sendFocus: false, synchronizedOutput: false, wraparound: true }), li = class extends D2 {
  constructor(e, i8, r8) {
    super();
    this._bufferService = e;
    this._logService = i8;
    this._optionsService = r8;
    this.isCursorInitialized = false;
    this.isCursorHidden = false;
    this._onData = this._register(new v2());
    this.onData = this._onData.event;
    this._onUserInput = this._register(new v2());
    this.onUserInput = this._onUserInput.event;
    this._onBinary = this._register(new v2());
    this.onBinary = this._onBinary.event;
    this._onRequestScrollToBottom = this._register(new v2());
    this.onRequestScrollToBottom = this._onRequestScrollToBottom.event;
    this.modes = oi(ul), this.decPrivateModes = oi(hl);
  }
  reset() {
    this.modes = oi(ul), this.decPrivateModes = oi(hl);
  }
  triggerDataEvent(e, i8 = false) {
    if (this._optionsService.rawOptions.disableStdin) return;
    let r8 = this._bufferService.buffer;
    i8 && this._optionsService.rawOptions.scrollOnUserInput && r8.ybase !== r8.ydisp && this._onRequestScrollToBottom.fire(), i8 && this._onUserInput.fire(), this._logService.debug(`sending data "${e}"`), this._logService.trace("sending data (codes)", () => e.split("").map((n) => n.charCodeAt(0))), this._onData.fire(e);
  }
  triggerBinaryEvent(e) {
    this._optionsService.rawOptions.disableStdin || (this._logService.debug(`sending binary "${e}"`), this._logService.trace("sending binary (codes)", () => e.split("").map((i8) => i8.charCodeAt(0))), this._onBinary.fire(e));
  }
};
li = M2([S(0, F2), S(1, nr), S(2, H2)], li);
var dl = { NONE: { events: 0, restrict: () => false }, X10: { events: 1, restrict: (s15) => s15.button === 4 || s15.action !== 1 ? false : (s15.ctrl = false, s15.alt = false, s15.shift = false, true) }, VT200: { events: 19, restrict: (s15) => s15.action !== 32 }, DRAG: { events: 23, restrict: (s15) => !(s15.action === 32 && s15.button === 3) }, ANY: { events: 31, restrict: (s15) => true } };
function Ms(s15, t) {
  let e = (s15.ctrl ? 16 : 0) | (s15.shift ? 4 : 0) | (s15.alt ? 8 : 0);
  return s15.button === 4 ? (e |= 64, e |= s15.action) : (e |= s15.button & 3, s15.button & 4 && (e |= 64), s15.button & 8 && (e |= 128), s15.action === 32 ? e |= 32 : s15.action === 0 && !t && (e |= 3)), e;
}
var Ps = String.fromCharCode, fl = { DEFAULT: (s15) => {
  let t = [Ms(s15, false) + 32, s15.col + 32, s15.row + 32];
  return t[0] > 255 || t[1] > 255 || t[2] > 255 ? "" : `\x1B[M${Ps(t[0])}${Ps(t[1])}${Ps(t[2])}`;
}, SGR: (s15) => {
  let t = s15.action === 0 && s15.button !== 4 ? "m" : "M";
  return `\x1B[<${Ms(s15, true)};${s15.col};${s15.row}${t}`;
}, SGR_PIXELS: (s15) => {
  let t = s15.action === 0 && s15.button !== 4 ? "m" : "M";
  return `\x1B[<${Ms(s15, true)};${s15.x};${s15.y}${t}`;
} }, ai = class extends D2 {
  constructor(e, i8, r8) {
    super();
    this._bufferService = e;
    this._coreService = i8;
    this._optionsService = r8;
    this._protocols = {};
    this._encodings = {};
    this._activeProtocol = "";
    this._activeEncoding = "";
    this._lastEvent = null;
    this._wheelPartialScroll = 0;
    this._onProtocolChange = this._register(new v2());
    this.onProtocolChange = this._onProtocolChange.event;
    for (let n of Object.keys(dl)) this.addProtocol(n, dl[n]);
    for (let n of Object.keys(fl)) this.addEncoding(n, fl[n]);
    this.reset();
  }
  addProtocol(e, i8) {
    this._protocols[e] = i8;
  }
  addEncoding(e, i8) {
    this._encodings[e] = i8;
  }
  get activeProtocol() {
    return this._activeProtocol;
  }
  get areMouseEventsActive() {
    return this._protocols[this._activeProtocol].events !== 0;
  }
  set activeProtocol(e) {
    if (!this._protocols[e]) throw new Error(`unknown protocol "${e}"`);
    this._activeProtocol = e, this._onProtocolChange.fire(this._protocols[e].events);
  }
  get activeEncoding() {
    return this._activeEncoding;
  }
  set activeEncoding(e) {
    if (!this._encodings[e]) throw new Error(`unknown encoding "${e}"`);
    this._activeEncoding = e;
  }
  reset() {
    this.activeProtocol = "NONE", this.activeEncoding = "DEFAULT", this._lastEvent = null, this._wheelPartialScroll = 0;
  }
  consumeWheelEvent(e, i8, r8) {
    if (e.deltaY === 0 || e.shiftKey || i8 === void 0 || r8 === void 0) return 0;
    let n = i8 / r8, o2 = this._applyScrollModifier(e.deltaY, e);
    return e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? (o2 /= n + 0, Math.abs(e.deltaY) < 50 && (o2 *= 0.3), this._wheelPartialScroll += o2, o2 = Math.floor(Math.abs(this._wheelPartialScroll)) * (this._wheelPartialScroll > 0 ? 1 : -1), this._wheelPartialScroll %= 1) : e.deltaMode === WheelEvent.DOM_DELTA_PAGE && (o2 *= this._bufferService.rows), o2;
  }
  _applyScrollModifier(e, i8) {
    return i8.altKey || i8.ctrlKey || i8.shiftKey ? e * this._optionsService.rawOptions.fastScrollSensitivity * this._optionsService.rawOptions.scrollSensitivity : e * this._optionsService.rawOptions.scrollSensitivity;
  }
  triggerMouseEvent(e) {
    if (e.col < 0 || e.col >= this._bufferService.cols || e.row < 0 || e.row >= this._bufferService.rows || e.button === 4 && e.action === 32 || e.button === 3 && e.action !== 32 || e.button !== 4 && (e.action === 2 || e.action === 3) || (e.col++, e.row++, e.action === 32 && this._lastEvent && this._equalEvents(this._lastEvent, e, this._activeEncoding === "SGR_PIXELS")) || !this._protocols[this._activeProtocol].restrict(e)) return false;
    let i8 = this._encodings[this._activeEncoding](e);
    return i8 && (this._activeEncoding === "DEFAULT" ? this._coreService.triggerBinaryEvent(i8) : this._coreService.triggerDataEvent(i8, true)), this._lastEvent = e, true;
  }
  explainEvents(e) {
    return { down: !!(e & 1), up: !!(e & 2), drag: !!(e & 4), move: !!(e & 8), wheel: !!(e & 16) };
  }
  _equalEvents(e, i8, r8) {
    if (r8) {
      if (e.x !== i8.x || e.y !== i8.y) return false;
    } else if (e.col !== i8.col || e.row !== i8.row) return false;
    return !(e.button !== i8.button || e.action !== i8.action || e.ctrl !== i8.ctrl || e.alt !== i8.alt || e.shift !== i8.shift);
  }
};
ai = M2([S(0, F2), S(1, ge), S(2, H2)], ai);
var Os = [[768, 879], [1155, 1158], [1160, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1539], [1552, 1557], [1611, 1630], [1648, 1648], [1750, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2305, 2306], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2388], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2672, 2673], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2883], [2893, 2893], [2902, 2902], [2946, 2946], [3008, 3008], [3021, 3021], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3393, 3395], [3405, 3405], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3769], [3771, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3984, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4146], [4150, 4151], [4153, 4153], [4184, 4185], [4448, 4607], [4959, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6157], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7616, 7626], [7678, 7679], [8203, 8207], [8234, 8238], [8288, 8291], [8298, 8303], [8400, 8431], [12330, 12335], [12441, 12442], [43014, 43014], [43019, 43019], [43045, 43046], [64286, 64286], [65024, 65039], [65056, 65059], [65279, 65279], [65529, 65531]], ac = [[68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [917505, 917505], [917536, 917631], [917760, 917999]], se2;
function cc(s15, t) {
  let e = 0, i8 = t.length - 1, r8;
  if (s15 < t[0][0] || s15 > t[i8][1]) return false;
  for (; i8 >= e; ) if (r8 = e + i8 >> 1, s15 > t[r8][1]) e = r8 + 1;
  else if (s15 < t[r8][0]) i8 = r8 - 1;
  else return true;
  return false;
}
var fn = class {
  constructor() {
    this.version = "6";
    if (!se2) {
      se2 = new Uint8Array(65536), se2.fill(1), se2[0] = 0, se2.fill(0, 1, 32), se2.fill(0, 127, 160), se2.fill(2, 4352, 4448), se2[9001] = 2, se2[9002] = 2, se2.fill(2, 11904, 42192), se2[12351] = 1, se2.fill(2, 44032, 55204), se2.fill(2, 63744, 64256), se2.fill(2, 65040, 65050), se2.fill(2, 65072, 65136), se2.fill(2, 65280, 65377), se2.fill(2, 65504, 65511);
      for (let t = 0; t < Os.length; ++t) se2.fill(0, Os[t][0], Os[t][1] + 1);
    }
  }
  wcwidth(t) {
    return t < 32 ? 0 : t < 127 ? 1 : t < 65536 ? se2[t] : cc(t, ac) ? 0 : t >= 131072 && t <= 196605 || t >= 196608 && t <= 262141 ? 2 : 1;
  }
  charProperties(t, e) {
    let i8 = this.wcwidth(t), r8 = i8 === 0 && e !== 0;
    if (r8) {
      let n = Ae2.extractWidth(e);
      n === 0 ? r8 = false : n > i8 && (i8 = n);
    }
    return Ae2.createPropertyValue(0, i8, r8);
  }
};
var Ae2 = class s13 {
  constructor() {
    this._providers = /* @__PURE__ */ Object.create(null);
    this._active = "";
    this._onChange = new v2();
    this.onChange = this._onChange.event;
    let t = new fn();
    this.register(t), this._active = t.version, this._activeProvider = t;
  }
  static extractShouldJoin(t) {
    return (t & 1) !== 0;
  }
  static extractWidth(t) {
    return t >> 1 & 3;
  }
  static extractCharKind(t) {
    return t >> 3;
  }
  static createPropertyValue(t, e, i8 = false) {
    return (t & 16777215) << 3 | (e & 3) << 1 | (i8 ? 1 : 0);
  }
  dispose() {
    this._onChange.dispose();
  }
  get versions() {
    return Object.keys(this._providers);
  }
  get activeVersion() {
    return this._active;
  }
  set activeVersion(t) {
    if (!this._providers[t]) throw new Error(`unknown Unicode version "${t}"`);
    this._active = t, this._activeProvider = this._providers[t], this._onChange.fire(t);
  }
  register(t) {
    this._providers[t.version] = t;
  }
  wcwidth(t) {
    return this._activeProvider.wcwidth(t);
  }
  getStringCellWidth(t) {
    let e = 0, i8 = 0, r8 = t.length;
    for (let n = 0; n < r8; ++n) {
      let o2 = t.charCodeAt(n);
      if (55296 <= o2 && o2 <= 56319) {
        if (++n >= r8) return e + this.wcwidth(o2);
        let u = t.charCodeAt(n);
        56320 <= u && u <= 57343 ? o2 = (o2 - 55296) * 1024 + u - 56320 + 65536 : e += this.wcwidth(u);
      }
      let l2 = this.charProperties(o2, i8), a = s13.extractWidth(l2);
      s13.extractShouldJoin(l2) && (a -= s13.extractWidth(i8)), e += a, i8 = l2;
    }
    return e;
  }
  charProperties(t, e) {
    return this._activeProvider.charProperties(t, e);
  }
};
var pn = class {
  constructor() {
    this.glevel = 0;
    this._charsets = [];
  }
  reset() {
    this.charset = void 0, this._charsets = [], this.glevel = 0;
  }
  setgLevel(t) {
    this.glevel = t, this.charset = this._charsets[t];
  }
  setgCharset(t, e) {
    this._charsets[t] = e, this.glevel === t && (this.charset = e);
  }
};
function Bs(s15) {
  var _a2;
  let e = (_a2 = s15.buffer.lines.get(s15.buffer.ybase + s15.buffer.y - 1)) == null ? void 0 : _a2.get(s15.cols - 1), i8 = s15.buffer.lines.get(s15.buffer.ybase + s15.buffer.y);
  i8 && e && (i8.isWrapped = e[3] !== 0 && e[3] !== 32);
}
var Vi2 = 2147483647, uc = 256, ci2 = class s14 {
  constructor(t = 32, e = 32) {
    this.maxLength = t;
    this.maxSubParamsLength = e;
    if (e > uc) throw new Error("maxSubParamsLength must not be greater than 256");
    this.params = new Int32Array(t), this.length = 0, this._subParams = new Int32Array(e), this._subParamsLength = 0, this._subParamsIdx = new Uint16Array(t), this._rejectDigits = false, this._rejectSubDigits = false, this._digitIsSub = false;
  }
  static fromArray(t) {
    let e = new s14();
    if (!t.length) return e;
    for (let i8 = Array.isArray(t[0]) ? 1 : 0; i8 < t.length; ++i8) {
      let r8 = t[i8];
      if (Array.isArray(r8)) for (let n = 0; n < r8.length; ++n) e.addSubParam(r8[n]);
      else e.addParam(r8);
    }
    return e;
  }
  clone() {
    let t = new s14(this.maxLength, this.maxSubParamsLength);
    return t.params.set(this.params), t.length = this.length, t._subParams.set(this._subParams), t._subParamsLength = this._subParamsLength, t._subParamsIdx.set(this._subParamsIdx), t._rejectDigits = this._rejectDigits, t._rejectSubDigits = this._rejectSubDigits, t._digitIsSub = this._digitIsSub, t;
  }
  toArray() {
    let t = [];
    for (let e = 0; e < this.length; ++e) {
      t.push(this.params[e]);
      let i8 = this._subParamsIdx[e] >> 8, r8 = this._subParamsIdx[e] & 255;
      r8 - i8 > 0 && t.push(Array.prototype.slice.call(this._subParams, i8, r8));
    }
    return t;
  }
  reset() {
    this.length = 0, this._subParamsLength = 0, this._rejectDigits = false, this._rejectSubDigits = false, this._digitIsSub = false;
  }
  addParam(t) {
    if (this._digitIsSub = false, this.length >= this.maxLength) {
      this._rejectDigits = true;
      return;
    }
    if (t < -1) throw new Error("values lesser than -1 are not allowed");
    this._subParamsIdx[this.length] = this._subParamsLength << 8 | this._subParamsLength, this.params[this.length++] = t > Vi2 ? Vi2 : t;
  }
  addSubParam(t) {
    if (this._digitIsSub = true, !!this.length) {
      if (this._rejectDigits || this._subParamsLength >= this.maxSubParamsLength) {
        this._rejectSubDigits = true;
        return;
      }
      if (t < -1) throw new Error("values lesser than -1 are not allowed");
      this._subParams[this._subParamsLength++] = t > Vi2 ? Vi2 : t, this._subParamsIdx[this.length - 1]++;
    }
  }
  hasSubParams(t) {
    return (this._subParamsIdx[t] & 255) - (this._subParamsIdx[t] >> 8) > 0;
  }
  getSubParams(t) {
    let e = this._subParamsIdx[t] >> 8, i8 = this._subParamsIdx[t] & 255;
    return i8 - e > 0 ? this._subParams.subarray(e, i8) : null;
  }
  getSubParamsAll() {
    let t = {};
    for (let e = 0; e < this.length; ++e) {
      let i8 = this._subParamsIdx[e] >> 8, r8 = this._subParamsIdx[e] & 255;
      r8 - i8 > 0 && (t[e] = this._subParams.slice(i8, r8));
    }
    return t;
  }
  addDigit(t) {
    let e;
    if (this._rejectDigits || !(e = this._digitIsSub ? this._subParamsLength : this.length) || this._digitIsSub && this._rejectSubDigits) return;
    let i8 = this._digitIsSub ? this._subParams : this.params, r8 = i8[e - 1];
    i8[e - 1] = ~r8 ? Math.min(r8 * 10 + t, Vi2) : t;
  }
};
var qi = [], mn = class {
  constructor() {
    this._state = 0;
    this._active = qi;
    this._id = -1;
    this._handlers = /* @__PURE__ */ Object.create(null);
    this._handlerFb = () => {
    };
    this._stack = { paused: false, loopPosition: 0, fallThrough: false };
  }
  registerHandler(t, e) {
    this._handlers[t] === void 0 && (this._handlers[t] = []);
    let i8 = this._handlers[t];
    return i8.push(e), { dispose: () => {
      let r8 = i8.indexOf(e);
      r8 !== -1 && i8.splice(r8, 1);
    } };
  }
  clearHandler(t) {
    this._handlers[t] && delete this._handlers[t];
  }
  setHandlerFallback(t) {
    this._handlerFb = t;
  }
  dispose() {
    this._handlers = /* @__PURE__ */ Object.create(null), this._handlerFb = () => {
    }, this._active = qi;
  }
  reset() {
    if (this._state === 2) for (let t = this._stack.paused ? this._stack.loopPosition - 1 : this._active.length - 1; t >= 0; --t) this._active[t].end(false);
    this._stack.paused = false, this._active = qi, this._id = -1, this._state = 0;
  }
  _start() {
    if (this._active = this._handlers[this._id] || qi, !this._active.length) this._handlerFb(this._id, "START");
    else for (let t = this._active.length - 1; t >= 0; t--) this._active[t].start();
  }
  _put(t, e, i8) {
    if (!this._active.length) this._handlerFb(this._id, "PUT", It(t, e, i8));
    else for (let r8 = this._active.length - 1; r8 >= 0; r8--) this._active[r8].put(t, e, i8);
  }
  start() {
    this.reset(), this._state = 1;
  }
  put(t, e, i8) {
    if (this._state !== 3) {
      if (this._state === 1) for (; e < i8; ) {
        let r8 = t[e++];
        if (r8 === 59) {
          this._state = 2, this._start();
          break;
        }
        if (r8 < 48 || 57 < r8) {
          this._state = 3;
          return;
        }
        this._id === -1 && (this._id = 0), this._id = this._id * 10 + r8 - 48;
      }
      this._state === 2 && i8 - e > 0 && this._put(t, e, i8);
    }
  }
  end(t, e = true) {
    if (this._state !== 0) {
      if (this._state !== 3) if (this._state === 1 && this._start(), !this._active.length) this._handlerFb(this._id, "END", t);
      else {
        let i8 = false, r8 = this._active.length - 1, n = false;
        if (this._stack.paused && (r8 = this._stack.loopPosition - 1, i8 = e, n = this._stack.fallThrough, this._stack.paused = false), !n && i8 === false) {
          for (; r8 >= 0 && (i8 = this._active[r8].end(t), i8 !== true); r8--) if (i8 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r8, this._stack.fallThrough = false, i8;
          r8--;
        }
        for (; r8 >= 0; r8--) if (i8 = this._active[r8].end(false), i8 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r8, this._stack.fallThrough = true, i8;
      }
      this._active = qi, this._id = -1, this._state = 0;
    }
  }
}, pe = class {
  constructor(t) {
    this._handler = t;
    this._data = "";
    this._hitLimit = false;
  }
  start() {
    this._data = "", this._hitLimit = false;
  }
  put(t, e, i8) {
    this._hitLimit || (this._data += It(t, e, i8), this._data.length > 1e7 && (this._data = "", this._hitLimit = true));
  }
  end(t) {
    let e = false;
    if (this._hitLimit) e = false;
    else if (t && (e = this._handler(this._data), e instanceof Promise)) return e.then((i8) => (this._data = "", this._hitLimit = false, i8));
    return this._data = "", this._hitLimit = false, e;
  }
};
var Yi = [], _n = class {
  constructor() {
    this._handlers = /* @__PURE__ */ Object.create(null);
    this._active = Yi;
    this._ident = 0;
    this._handlerFb = () => {
    };
    this._stack = { paused: false, loopPosition: 0, fallThrough: false };
  }
  dispose() {
    this._handlers = /* @__PURE__ */ Object.create(null), this._handlerFb = () => {
    }, this._active = Yi;
  }
  registerHandler(t, e) {
    this._handlers[t] === void 0 && (this._handlers[t] = []);
    let i8 = this._handlers[t];
    return i8.push(e), { dispose: () => {
      let r8 = i8.indexOf(e);
      r8 !== -1 && i8.splice(r8, 1);
    } };
  }
  clearHandler(t) {
    this._handlers[t] && delete this._handlers[t];
  }
  setHandlerFallback(t) {
    this._handlerFb = t;
  }
  reset() {
    if (this._active.length) for (let t = this._stack.paused ? this._stack.loopPosition - 1 : this._active.length - 1; t >= 0; --t) this._active[t].unhook(false);
    this._stack.paused = false, this._active = Yi, this._ident = 0;
  }
  hook(t, e) {
    if (this.reset(), this._ident = t, this._active = this._handlers[t] || Yi, !this._active.length) this._handlerFb(this._ident, "HOOK", e);
    else for (let i8 = this._active.length - 1; i8 >= 0; i8--) this._active[i8].hook(e);
  }
  put(t, e, i8) {
    if (!this._active.length) this._handlerFb(this._ident, "PUT", It(t, e, i8));
    else for (let r8 = this._active.length - 1; r8 >= 0; r8--) this._active[r8].put(t, e, i8);
  }
  unhook(t, e = true) {
    if (!this._active.length) this._handlerFb(this._ident, "UNHOOK", t);
    else {
      let i8 = false, r8 = this._active.length - 1, n = false;
      if (this._stack.paused && (r8 = this._stack.loopPosition - 1, i8 = e, n = this._stack.fallThrough, this._stack.paused = false), !n && i8 === false) {
        for (; r8 >= 0 && (i8 = this._active[r8].unhook(t), i8 !== true); r8--) if (i8 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r8, this._stack.fallThrough = false, i8;
        r8--;
      }
      for (; r8 >= 0; r8--) if (i8 = this._active[r8].unhook(false), i8 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r8, this._stack.fallThrough = true, i8;
    }
    this._active = Yi, this._ident = 0;
  }
}, ji = new ci2();
ji.addParam(0);
var Xi = class {
  constructor(t) {
    this._handler = t;
    this._data = "";
    this._params = ji;
    this._hitLimit = false;
  }
  hook(t) {
    this._params = t.length > 1 || t.params[0] ? t.clone() : ji, this._data = "", this._hitLimit = false;
  }
  put(t, e, i8) {
    this._hitLimit || (this._data += It(t, e, i8), this._data.length > 1e7 && (this._data = "", this._hitLimit = true));
  }
  unhook(t) {
    let e = false;
    if (this._hitLimit) e = false;
    else if (t && (e = this._handler(this._data, this._params), e instanceof Promise)) return e.then((i8) => (this._params = ji, this._data = "", this._hitLimit = false, i8));
    return this._params = ji, this._data = "", this._hitLimit = false, e;
  }
};
var Fs = class {
  constructor(t) {
    this.table = new Uint8Array(t);
  }
  setDefault(t, e) {
    this.table.fill(t << 4 | e);
  }
  add(t, e, i8, r8) {
    this.table[e << 8 | t] = i8 << 4 | r8;
  }
  addMany(t, e, i8, r8) {
    for (let n = 0; n < t.length; n++) this.table[e << 8 | t[n]] = i8 << 4 | r8;
  }
}, ke2 = 160, hc = (function() {
  let s15 = new Fs(4095), e = Array.apply(null, Array(256)).map((a, u) => u), i8 = (a, u) => e.slice(a, u), r8 = i8(32, 127), n = i8(0, 24);
  n.push(25), n.push.apply(n, i8(28, 32));
  let o2 = i8(0, 14), l2;
  s15.setDefault(1, 0), s15.addMany(r8, 0, 2, 0);
  for (l2 in o2) s15.addMany([24, 26, 153, 154], l2, 3, 0), s15.addMany(i8(128, 144), l2, 3, 0), s15.addMany(i8(144, 152), l2, 3, 0), s15.add(156, l2, 0, 0), s15.add(27, l2, 11, 1), s15.add(157, l2, 4, 8), s15.addMany([152, 158, 159], l2, 0, 7), s15.add(155, l2, 11, 3), s15.add(144, l2, 11, 9);
  return s15.addMany(n, 0, 3, 0), s15.addMany(n, 1, 3, 1), s15.add(127, 1, 0, 1), s15.addMany(n, 8, 0, 8), s15.addMany(n, 3, 3, 3), s15.add(127, 3, 0, 3), s15.addMany(n, 4, 3, 4), s15.add(127, 4, 0, 4), s15.addMany(n, 6, 3, 6), s15.addMany(n, 5, 3, 5), s15.add(127, 5, 0, 5), s15.addMany(n, 2, 3, 2), s15.add(127, 2, 0, 2), s15.add(93, 1, 4, 8), s15.addMany(r8, 8, 5, 8), s15.add(127, 8, 5, 8), s15.addMany([156, 27, 24, 26, 7], 8, 6, 0), s15.addMany(i8(28, 32), 8, 0, 8), s15.addMany([88, 94, 95], 1, 0, 7), s15.addMany(r8, 7, 0, 7), s15.addMany(n, 7, 0, 7), s15.add(156, 7, 0, 0), s15.add(127, 7, 0, 7), s15.add(91, 1, 11, 3), s15.addMany(i8(64, 127), 3, 7, 0), s15.addMany(i8(48, 60), 3, 8, 4), s15.addMany([60, 61, 62, 63], 3, 9, 4), s15.addMany(i8(48, 60), 4, 8, 4), s15.addMany(i8(64, 127), 4, 7, 0), s15.addMany([60, 61, 62, 63], 4, 0, 6), s15.addMany(i8(32, 64), 6, 0, 6), s15.add(127, 6, 0, 6), s15.addMany(i8(64, 127), 6, 0, 0), s15.addMany(i8(32, 48), 3, 9, 5), s15.addMany(i8(32, 48), 5, 9, 5), s15.addMany(i8(48, 64), 5, 0, 6), s15.addMany(i8(64, 127), 5, 7, 0), s15.addMany(i8(32, 48), 4, 9, 5), s15.addMany(i8(32, 48), 1, 9, 2), s15.addMany(i8(32, 48), 2, 9, 2), s15.addMany(i8(48, 127), 2, 10, 0), s15.addMany(i8(48, 80), 1, 10, 0), s15.addMany(i8(81, 88), 1, 10, 0), s15.addMany([89, 90, 92], 1, 10, 0), s15.addMany(i8(96, 127), 1, 10, 0), s15.add(80, 1, 11, 9), s15.addMany(n, 9, 0, 9), s15.add(127, 9, 0, 9), s15.addMany(i8(28, 32), 9, 0, 9), s15.addMany(i8(32, 48), 9, 9, 12), s15.addMany(i8(48, 60), 9, 8, 10), s15.addMany([60, 61, 62, 63], 9, 9, 10), s15.addMany(n, 11, 0, 11), s15.addMany(i8(32, 128), 11, 0, 11), s15.addMany(i8(28, 32), 11, 0, 11), s15.addMany(n, 10, 0, 10), s15.add(127, 10, 0, 10), s15.addMany(i8(28, 32), 10, 0, 10), s15.addMany(i8(48, 60), 10, 8, 10), s15.addMany([60, 61, 62, 63], 10, 0, 11), s15.addMany(i8(32, 48), 10, 9, 12), s15.addMany(n, 12, 0, 12), s15.add(127, 12, 0, 12), s15.addMany(i8(28, 32), 12, 0, 12), s15.addMany(i8(32, 48), 12, 9, 12), s15.addMany(i8(48, 64), 12, 0, 11), s15.addMany(i8(64, 127), 12, 12, 13), s15.addMany(i8(64, 127), 10, 12, 13), s15.addMany(i8(64, 127), 9, 12, 13), s15.addMany(n, 13, 13, 13), s15.addMany(r8, 13, 13, 13), s15.add(127, 13, 0, 13), s15.addMany([27, 156, 24, 26], 13, 14, 0), s15.add(ke2, 0, 2, 0), s15.add(ke2, 8, 5, 8), s15.add(ke2, 6, 0, 6), s15.add(ke2, 11, 0, 11), s15.add(ke2, 13, 13, 13), s15;
})(), bn = class extends D2 {
  constructor(e = hc) {
    super();
    this._transitions = e;
    this._parseStack = { state: 0, handlers: [], handlerPos: 0, transition: 0, chunkPos: 0 };
    this.initialState = 0, this.currentState = this.initialState, this._params = new ci2(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0, this._printHandlerFb = (i8, r8, n) => {
    }, this._executeHandlerFb = (i8) => {
    }, this._csiHandlerFb = (i8, r8) => {
    }, this._escHandlerFb = (i8) => {
    }, this._errorHandlerFb = (i8) => i8, this._printHandler = this._printHandlerFb, this._executeHandlers = /* @__PURE__ */ Object.create(null), this._csiHandlers = /* @__PURE__ */ Object.create(null), this._escHandlers = /* @__PURE__ */ Object.create(null), this._register(C3(() => {
      this._csiHandlers = /* @__PURE__ */ Object.create(null), this._executeHandlers = /* @__PURE__ */ Object.create(null), this._escHandlers = /* @__PURE__ */ Object.create(null);
    })), this._oscParser = this._register(new mn()), this._dcsParser = this._register(new _n()), this._errorHandler = this._errorHandlerFb, this.registerEscHandler({ final: "\\" }, () => true);
  }
  _identifier(e, i8 = [64, 126]) {
    let r8 = 0;
    if (e.prefix) {
      if (e.prefix.length > 1) throw new Error("only one byte as prefix supported");
      if (r8 = e.prefix.charCodeAt(0), r8 && 60 > r8 || r8 > 63) throw new Error("prefix must be in range 0x3c .. 0x3f");
    }
    if (e.intermediates) {
      if (e.intermediates.length > 2) throw new Error("only two bytes as intermediates are supported");
      for (let o2 = 0; o2 < e.intermediates.length; ++o2) {
        let l2 = e.intermediates.charCodeAt(o2);
        if (32 > l2 || l2 > 47) throw new Error("intermediate must be in range 0x20 .. 0x2f");
        r8 <<= 8, r8 |= l2;
      }
    }
    if (e.final.length !== 1) throw new Error("final must be a single byte");
    let n = e.final.charCodeAt(0);
    if (i8[0] > n || n > i8[1]) throw new Error(`final must be in range ${i8[0]} .. ${i8[1]}`);
    return r8 <<= 8, r8 |= n, r8;
  }
  identToString(e) {
    let i8 = [];
    for (; e; ) i8.push(String.fromCharCode(e & 255)), e >>= 8;
    return i8.reverse().join("");
  }
  setPrintHandler(e) {
    this._printHandler = e;
  }
  clearPrintHandler() {
    this._printHandler = this._printHandlerFb;
  }
  registerEscHandler(e, i8) {
    let r8 = this._identifier(e, [48, 126]);
    this._escHandlers[r8] === void 0 && (this._escHandlers[r8] = []);
    let n = this._escHandlers[r8];
    return n.push(i8), { dispose: () => {
      let o2 = n.indexOf(i8);
      o2 !== -1 && n.splice(o2, 1);
    } };
  }
  clearEscHandler(e) {
    this._escHandlers[this._identifier(e, [48, 126])] && delete this._escHandlers[this._identifier(e, [48, 126])];
  }
  setEscHandlerFallback(e) {
    this._escHandlerFb = e;
  }
  setExecuteHandler(e, i8) {
    this._executeHandlers[e.charCodeAt(0)] = i8;
  }
  clearExecuteHandler(e) {
    this._executeHandlers[e.charCodeAt(0)] && delete this._executeHandlers[e.charCodeAt(0)];
  }
  setExecuteHandlerFallback(e) {
    this._executeHandlerFb = e;
  }
  registerCsiHandler(e, i8) {
    let r8 = this._identifier(e);
    this._csiHandlers[r8] === void 0 && (this._csiHandlers[r8] = []);
    let n = this._csiHandlers[r8];
    return n.push(i8), { dispose: () => {
      let o2 = n.indexOf(i8);
      o2 !== -1 && n.splice(o2, 1);
    } };
  }
  clearCsiHandler(e) {
    this._csiHandlers[this._identifier(e)] && delete this._csiHandlers[this._identifier(e)];
  }
  setCsiHandlerFallback(e) {
    this._csiHandlerFb = e;
  }
  registerDcsHandler(e, i8) {
    return this._dcsParser.registerHandler(this._identifier(e), i8);
  }
  clearDcsHandler(e) {
    this._dcsParser.clearHandler(this._identifier(e));
  }
  setDcsHandlerFallback(e) {
    this._dcsParser.setHandlerFallback(e);
  }
  registerOscHandler(e, i8) {
    return this._oscParser.registerHandler(e, i8);
  }
  clearOscHandler(e) {
    this._oscParser.clearHandler(e);
  }
  setOscHandlerFallback(e) {
    this._oscParser.setHandlerFallback(e);
  }
  setErrorHandler(e) {
    this._errorHandler = e;
  }
  clearErrorHandler() {
    this._errorHandler = this._errorHandlerFb;
  }
  reset() {
    this.currentState = this.initialState, this._oscParser.reset(), this._dcsParser.reset(), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0, this._parseStack.state !== 0 && (this._parseStack.state = 2, this._parseStack.handlers = []);
  }
  _preserveStack(e, i8, r8, n, o2) {
    this._parseStack.state = e, this._parseStack.handlers = i8, this._parseStack.handlerPos = r8, this._parseStack.transition = n, this._parseStack.chunkPos = o2;
  }
  parse(e, i8, r8) {
    let n = 0, o2 = 0, l2 = 0, a;
    if (this._parseStack.state) if (this._parseStack.state === 2) this._parseStack.state = 0, l2 = this._parseStack.chunkPos + 1;
    else {
      if (r8 === void 0 || this._parseStack.state === 1) throw this._parseStack.state = 1, new Error("improper continuation due to previous async handler, giving up parsing");
      let u = this._parseStack.handlers, h2 = this._parseStack.handlerPos - 1;
      switch (this._parseStack.state) {
        case 3:
          if (r8 === false && h2 > -1) {
            for (; h2 >= 0 && (a = u[h2](this._params), a !== true); h2--) if (a instanceof Promise) return this._parseStack.handlerPos = h2, a;
          }
          this._parseStack.handlers = [];
          break;
        case 4:
          if (r8 === false && h2 > -1) {
            for (; h2 >= 0 && (a = u[h2](), a !== true); h2--) if (a instanceof Promise) return this._parseStack.handlerPos = h2, a;
          }
          this._parseStack.handlers = [];
          break;
        case 6:
          if (n = e[this._parseStack.chunkPos], a = this._dcsParser.unhook(n !== 24 && n !== 26, r8), a) return a;
          n === 27 && (this._parseStack.transition |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0;
          break;
        case 5:
          if (n = e[this._parseStack.chunkPos], a = this._oscParser.end(n !== 24 && n !== 26, r8), a) return a;
          n === 27 && (this._parseStack.transition |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0;
          break;
      }
      this._parseStack.state = 0, l2 = this._parseStack.chunkPos + 1, this.precedingJoinState = 0, this.currentState = this._parseStack.transition & 15;
    }
    for (let u = l2; u < i8; ++u) {
      switch (n = e[u], o2 = this._transitions.table[this.currentState << 8 | (n < 160 ? n : ke2)], o2 >> 4) {
        case 2:
          for (let m2 = u + 1; ; ++m2) {
            if (m2 >= i8 || (n = e[m2]) < 32 || n > 126 && n < ke2) {
              this._printHandler(e, u, m2), u = m2 - 1;
              break;
            }
            if (++m2 >= i8 || (n = e[m2]) < 32 || n > 126 && n < ke2) {
              this._printHandler(e, u, m2), u = m2 - 1;
              break;
            }
            if (++m2 >= i8 || (n = e[m2]) < 32 || n > 126 && n < ke2) {
              this._printHandler(e, u, m2), u = m2 - 1;
              break;
            }
            if (++m2 >= i8 || (n = e[m2]) < 32 || n > 126 && n < ke2) {
              this._printHandler(e, u, m2), u = m2 - 1;
              break;
            }
          }
          break;
        case 3:
          this._executeHandlers[n] ? this._executeHandlers[n]() : this._executeHandlerFb(n), this.precedingJoinState = 0;
          break;
        case 0:
          break;
        case 1:
          if (this._errorHandler({ position: u, code: n, currentState: this.currentState, collect: this._collect, params: this._params, abort: false }).abort) return;
          break;
        case 7:
          let c = this._csiHandlers[this._collect << 8 | n], d = c ? c.length - 1 : -1;
          for (; d >= 0 && (a = c[d](this._params), a !== true); d--) if (a instanceof Promise) return this._preserveStack(3, c, d, o2, u), a;
          d < 0 && this._csiHandlerFb(this._collect << 8 | n, this._params), this.precedingJoinState = 0;
          break;
        case 8:
          do
            switch (n) {
              case 59:
                this._params.addParam(0);
                break;
              case 58:
                this._params.addSubParam(-1);
                break;
              default:
                this._params.addDigit(n - 48);
            }
          while (++u < i8 && (n = e[u]) > 47 && n < 60);
          u--;
          break;
        case 9:
          this._collect <<= 8, this._collect |= n;
          break;
        case 10:
          let _3 = this._escHandlers[this._collect << 8 | n], p = _3 ? _3.length - 1 : -1;
          for (; p >= 0 && (a = _3[p](), a !== true); p--) if (a instanceof Promise) return this._preserveStack(4, _3, p, o2, u), a;
          p < 0 && this._escHandlerFb(this._collect << 8 | n), this.precedingJoinState = 0;
          break;
        case 11:
          this._params.reset(), this._params.addParam(0), this._collect = 0;
          break;
        case 12:
          this._dcsParser.hook(this._collect << 8 | n, this._params);
          break;
        case 13:
          for (let m2 = u + 1; ; ++m2) if (m2 >= i8 || (n = e[m2]) === 24 || n === 26 || n === 27 || n > 127 && n < ke2) {
            this._dcsParser.put(e, u, m2), u = m2 - 1;
            break;
          }
          break;
        case 14:
          if (a = this._dcsParser.unhook(n !== 24 && n !== 26), a) return this._preserveStack(6, [], 0, o2, u), a;
          n === 27 && (o2 |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0;
          break;
        case 4:
          this._oscParser.start();
          break;
        case 5:
          for (let m2 = u + 1; ; m2++) if (m2 >= i8 || (n = e[m2]) < 32 || n > 127 && n < ke2) {
            this._oscParser.put(e, u, m2), u = m2 - 1;
            break;
          }
          break;
        case 6:
          if (a = this._oscParser.end(n !== 24 && n !== 26), a) return this._preserveStack(5, [], 0, o2, u), a;
          n === 27 && (o2 |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0;
          break;
      }
      this.currentState = o2 & 15;
    }
  }
};
var dc = /^([\da-f])\/([\da-f])\/([\da-f])$|^([\da-f]{2})\/([\da-f]{2})\/([\da-f]{2})$|^([\da-f]{3})\/([\da-f]{3})\/([\da-f]{3})$|^([\da-f]{4})\/([\da-f]{4})\/([\da-f]{4})$/, fc = /^[\da-f]+$/;
function Ws(s15) {
  if (!s15) return;
  let t = s15.toLowerCase();
  if (t.indexOf("rgb:") === 0) {
    t = t.slice(4);
    let e = dc.exec(t);
    if (e) {
      let i8 = e[1] ? 15 : e[4] ? 255 : e[7] ? 4095 : 65535;
      return [Math.round(parseInt(e[1] || e[4] || e[7] || e[10], 16) / i8 * 255), Math.round(parseInt(e[2] || e[5] || e[8] || e[11], 16) / i8 * 255), Math.round(parseInt(e[3] || e[6] || e[9] || e[12], 16) / i8 * 255)];
    }
  } else if (t.indexOf("#") === 0 && (t = t.slice(1), fc.exec(t) && [3, 6, 9, 12].includes(t.length))) {
    let e = t.length / 3, i8 = [0, 0, 0];
    for (let r8 = 0; r8 < 3; ++r8) {
      let n = parseInt(t.slice(e * r8, e * r8 + e), 16);
      i8[r8] = e === 1 ? n << 4 : e === 2 ? n : e === 3 ? n >> 4 : n >> 8;
    }
    return i8;
  }
}
function Hs(s15, t) {
  let e = s15.toString(16), i8 = e.length < 2 ? "0" + e : e;
  switch (t) {
    case 4:
      return e[0];
    case 8:
      return i8;
    case 12:
      return (i8 + i8).slice(0, 3);
    default:
      return i8 + i8;
  }
}
function ml(s15, t = 16) {
  let [e, i8, r8] = s15;
  return `rgb:${Hs(e, t)}/${Hs(i8, t)}/${Hs(r8, t)}`;
}
var mc = { "(": 0, ")": 1, "*": 2, "+": 3, "-": 1, ".": 2 }, ut2 = 131072, _l = 10;
function bl(s15, t) {
  if (s15 > 24) return t.setWinLines || false;
  switch (s15) {
    case 1:
      return !!t.restoreWin;
    case 2:
      return !!t.minimizeWin;
    case 3:
      return !!t.setWinPosition;
    case 4:
      return !!t.setWinSizePixels;
    case 5:
      return !!t.raiseWin;
    case 6:
      return !!t.lowerWin;
    case 7:
      return !!t.refreshWin;
    case 8:
      return !!t.setWinSizeChars;
    case 9:
      return !!t.maximizeWin;
    case 10:
      return !!t.fullscreenWin;
    case 11:
      return !!t.getWinState;
    case 13:
      return !!t.getWinPosition;
    case 14:
      return !!t.getWinSizePixels;
    case 15:
      return !!t.getScreenSizePixels;
    case 16:
      return !!t.getCellSizePixels;
    case 18:
      return !!t.getWinSizeChars;
    case 19:
      return !!t.getScreenSizeChars;
    case 20:
      return !!t.getIconTitle;
    case 21:
      return !!t.getWinTitle;
    case 22:
      return !!t.pushTitle;
    case 23:
      return !!t.popTitle;
    case 24:
      return !!t.setWinLines;
  }
  return false;
}
var vl = 5e3, gl = 0, vn = class extends D2 {
  constructor(e, i8, r8, n, o2, l2, a, u, h2 = new bn()) {
    super();
    this._bufferService = e;
    this._charsetService = i8;
    this._coreService = r8;
    this._logService = n;
    this._optionsService = o2;
    this._oscLinkService = l2;
    this._coreMouseService = a;
    this._unicodeService = u;
    this._parser = h2;
    this._parseBuffer = new Uint32Array(4096);
    this._stringDecoder = new er();
    this._utf8Decoder = new tr();
    this._windowTitle = "";
    this._iconName = "";
    this._windowTitleStack = [];
    this._iconNameStack = [];
    this._curAttrData = X.clone();
    this._eraseAttrDataInternal = X.clone();
    this._onRequestBell = this._register(new v2());
    this.onRequestBell = this._onRequestBell.event;
    this._onRequestRefreshRows = this._register(new v2());
    this.onRequestRefreshRows = this._onRequestRefreshRows.event;
    this._onRequestReset = this._register(new v2());
    this.onRequestReset = this._onRequestReset.event;
    this._onRequestSendFocus = this._register(new v2());
    this.onRequestSendFocus = this._onRequestSendFocus.event;
    this._onRequestSyncScrollBar = this._register(new v2());
    this.onRequestSyncScrollBar = this._onRequestSyncScrollBar.event;
    this._onRequestWindowsOptionsReport = this._register(new v2());
    this.onRequestWindowsOptionsReport = this._onRequestWindowsOptionsReport.event;
    this._onA11yChar = this._register(new v2());
    this.onA11yChar = this._onA11yChar.event;
    this._onA11yTab = this._register(new v2());
    this.onA11yTab = this._onA11yTab.event;
    this._onCursorMove = this._register(new v2());
    this.onCursorMove = this._onCursorMove.event;
    this._onLineFeed = this._register(new v2());
    this.onLineFeed = this._onLineFeed.event;
    this._onScroll = this._register(new v2());
    this.onScroll = this._onScroll.event;
    this._onTitleChange = this._register(new v2());
    this.onTitleChange = this._onTitleChange.event;
    this._onColor = this._register(new v2());
    this.onColor = this._onColor.event;
    this._parseStack = { paused: false, cursorStartX: 0, cursorStartY: 0, decodedLength: 0, position: 0 };
    this._specialColors = [256, 257, 258];
    this._register(this._parser), this._dirtyRowTracker = new Zi(this._bufferService), this._activeBuffer = this._bufferService.buffer, this._register(this._bufferService.buffers.onBufferActivate((c) => this._activeBuffer = c.activeBuffer)), this._parser.setCsiHandlerFallback((c, d) => {
      this._logService.debug("Unknown CSI code: ", { identifier: this._parser.identToString(c), params: d.toArray() });
    }), this._parser.setEscHandlerFallback((c) => {
      this._logService.debug("Unknown ESC code: ", { identifier: this._parser.identToString(c) });
    }), this._parser.setExecuteHandlerFallback((c) => {
      this._logService.debug("Unknown EXECUTE code: ", { code: c });
    }), this._parser.setOscHandlerFallback((c, d, _3) => {
      this._logService.debug("Unknown OSC code: ", { identifier: c, action: d, data: _3 });
    }), this._parser.setDcsHandlerFallback((c, d, _3) => {
      d === "HOOK" && (_3 = _3.toArray()), this._logService.debug("Unknown DCS code: ", { identifier: this._parser.identToString(c), action: d, payload: _3 });
    }), this._parser.setPrintHandler((c, d, _3) => this.print(c, d, _3)), this._parser.registerCsiHandler({ final: "@" }, (c) => this.insertChars(c)), this._parser.registerCsiHandler({ intermediates: " ", final: "@" }, (c) => this.scrollLeft(c)), this._parser.registerCsiHandler({ final: "A" }, (c) => this.cursorUp(c)), this._parser.registerCsiHandler({ intermediates: " ", final: "A" }, (c) => this.scrollRight(c)), this._parser.registerCsiHandler({ final: "B" }, (c) => this.cursorDown(c)), this._parser.registerCsiHandler({ final: "C" }, (c) => this.cursorForward(c)), this._parser.registerCsiHandler({ final: "D" }, (c) => this.cursorBackward(c)), this._parser.registerCsiHandler({ final: "E" }, (c) => this.cursorNextLine(c)), this._parser.registerCsiHandler({ final: "F" }, (c) => this.cursorPrecedingLine(c)), this._parser.registerCsiHandler({ final: "G" }, (c) => this.cursorCharAbsolute(c)), this._parser.registerCsiHandler({ final: "H" }, (c) => this.cursorPosition(c)), this._parser.registerCsiHandler({ final: "I" }, (c) => this.cursorForwardTab(c)), this._parser.registerCsiHandler({ final: "J" }, (c) => this.eraseInDisplay(c, false)), this._parser.registerCsiHandler({ prefix: "?", final: "J" }, (c) => this.eraseInDisplay(c, true)), this._parser.registerCsiHandler({ final: "K" }, (c) => this.eraseInLine(c, false)), this._parser.registerCsiHandler({ prefix: "?", final: "K" }, (c) => this.eraseInLine(c, true)), this._parser.registerCsiHandler({ final: "L" }, (c) => this.insertLines(c)), this._parser.registerCsiHandler({ final: "M" }, (c) => this.deleteLines(c)), this._parser.registerCsiHandler({ final: "P" }, (c) => this.deleteChars(c)), this._parser.registerCsiHandler({ final: "S" }, (c) => this.scrollUp(c)), this._parser.registerCsiHandler({ final: "T" }, (c) => this.scrollDown(c)), this._parser.registerCsiHandler({ final: "X" }, (c) => this.eraseChars(c)), this._parser.registerCsiHandler({ final: "Z" }, (c) => this.cursorBackwardTab(c)), this._parser.registerCsiHandler({ final: "`" }, (c) => this.charPosAbsolute(c)), this._parser.registerCsiHandler({ final: "a" }, (c) => this.hPositionRelative(c)), this._parser.registerCsiHandler({ final: "b" }, (c) => this.repeatPrecedingCharacter(c)), this._parser.registerCsiHandler({ final: "c" }, (c) => this.sendDeviceAttributesPrimary(c)), this._parser.registerCsiHandler({ prefix: ">", final: "c" }, (c) => this.sendDeviceAttributesSecondary(c)), this._parser.registerCsiHandler({ final: "d" }, (c) => this.linePosAbsolute(c)), this._parser.registerCsiHandler({ final: "e" }, (c) => this.vPositionRelative(c)), this._parser.registerCsiHandler({ final: "f" }, (c) => this.hVPosition(c)), this._parser.registerCsiHandler({ final: "g" }, (c) => this.tabClear(c)), this._parser.registerCsiHandler({ final: "h" }, (c) => this.setMode(c)), this._parser.registerCsiHandler({ prefix: "?", final: "h" }, (c) => this.setModePrivate(c)), this._parser.registerCsiHandler({ final: "l" }, (c) => this.resetMode(c)), this._parser.registerCsiHandler({ prefix: "?", final: "l" }, (c) => this.resetModePrivate(c)), this._parser.registerCsiHandler({ final: "m" }, (c) => this.charAttributes(c)), this._parser.registerCsiHandler({ final: "n" }, (c) => this.deviceStatus(c)), this._parser.registerCsiHandler({ prefix: "?", final: "n" }, (c) => this.deviceStatusPrivate(c)), this._parser.registerCsiHandler({ intermediates: "!", final: "p" }, (c) => this.softReset(c)), this._parser.registerCsiHandler({ intermediates: " ", final: "q" }, (c) => this.setCursorStyle(c)), this._parser.registerCsiHandler({ final: "r" }, (c) => this.setScrollRegion(c)), this._parser.registerCsiHandler({ final: "s" }, (c) => this.saveCursor(c)), this._parser.registerCsiHandler({ final: "t" }, (c) => this.windowOptions(c)), this._parser.registerCsiHandler({ final: "u" }, (c) => this.restoreCursor(c)), this._parser.registerCsiHandler({ intermediates: "'", final: "}" }, (c) => this.insertColumns(c)), this._parser.registerCsiHandler({ intermediates: "'", final: "~" }, (c) => this.deleteColumns(c)), this._parser.registerCsiHandler({ intermediates: '"', final: "q" }, (c) => this.selectProtected(c)), this._parser.registerCsiHandler({ intermediates: "$", final: "p" }, (c) => this.requestMode(c, true)), this._parser.registerCsiHandler({ prefix: "?", intermediates: "$", final: "p" }, (c) => this.requestMode(c, false)), this._parser.setExecuteHandler(b.BEL, () => this.bell()), this._parser.setExecuteHandler(b.LF, () => this.lineFeed()), this._parser.setExecuteHandler(b.VT, () => this.lineFeed()), this._parser.setExecuteHandler(b.FF, () => this.lineFeed()), this._parser.setExecuteHandler(b.CR, () => this.carriageReturn()), this._parser.setExecuteHandler(b.BS, () => this.backspace()), this._parser.setExecuteHandler(b.HT, () => this.tab()), this._parser.setExecuteHandler(b.SO, () => this.shiftOut()), this._parser.setExecuteHandler(b.SI, () => this.shiftIn()), this._parser.setExecuteHandler(Ai.IND, () => this.index()), this._parser.setExecuteHandler(Ai.NEL, () => this.nextLine()), this._parser.setExecuteHandler(Ai.HTS, () => this.tabSet()), this._parser.registerOscHandler(0, new pe((c) => (this.setTitle(c), this.setIconName(c), true))), this._parser.registerOscHandler(1, new pe((c) => this.setIconName(c))), this._parser.registerOscHandler(2, new pe((c) => this.setTitle(c))), this._parser.registerOscHandler(4, new pe((c) => this.setOrReportIndexedColor(c))), this._parser.registerOscHandler(8, new pe((c) => this.setHyperlink(c))), this._parser.registerOscHandler(10, new pe((c) => this.setOrReportFgColor(c))), this._parser.registerOscHandler(11, new pe((c) => this.setOrReportBgColor(c))), this._parser.registerOscHandler(12, new pe((c) => this.setOrReportCursorColor(c))), this._parser.registerOscHandler(104, new pe((c) => this.restoreIndexedColor(c))), this._parser.registerOscHandler(110, new pe((c) => this.restoreFgColor(c))), this._parser.registerOscHandler(111, new pe((c) => this.restoreBgColor(c))), this._parser.registerOscHandler(112, new pe((c) => this.restoreCursorColor(c))), this._parser.registerEscHandler({ final: "7" }, () => this.saveCursor()), this._parser.registerEscHandler({ final: "8" }, () => this.restoreCursor()), this._parser.registerEscHandler({ final: "D" }, () => this.index()), this._parser.registerEscHandler({ final: "E" }, () => this.nextLine()), this._parser.registerEscHandler({ final: "H" }, () => this.tabSet()), this._parser.registerEscHandler({ final: "M" }, () => this.reverseIndex()), this._parser.registerEscHandler({ final: "=" }, () => this.keypadApplicationMode()), this._parser.registerEscHandler({ final: ">" }, () => this.keypadNumericMode()), this._parser.registerEscHandler({ final: "c" }, () => this.fullReset()), this._parser.registerEscHandler({ final: "n" }, () => this.setgLevel(2)), this._parser.registerEscHandler({ final: "o" }, () => this.setgLevel(3)), this._parser.registerEscHandler({ final: "|" }, () => this.setgLevel(3)), this._parser.registerEscHandler({ final: "}" }, () => this.setgLevel(2)), this._parser.registerEscHandler({ final: "~" }, () => this.setgLevel(1)), this._parser.registerEscHandler({ intermediates: "%", final: "@" }, () => this.selectDefaultCharset()), this._parser.registerEscHandler({ intermediates: "%", final: "G" }, () => this.selectDefaultCharset());
    for (let c in ne) this._parser.registerEscHandler({ intermediates: "(", final: c }, () => this.selectCharset("(" + c)), this._parser.registerEscHandler({ intermediates: ")", final: c }, () => this.selectCharset(")" + c)), this._parser.registerEscHandler({ intermediates: "*", final: c }, () => this.selectCharset("*" + c)), this._parser.registerEscHandler({ intermediates: "+", final: c }, () => this.selectCharset("+" + c)), this._parser.registerEscHandler({ intermediates: "-", final: c }, () => this.selectCharset("-" + c)), this._parser.registerEscHandler({ intermediates: ".", final: c }, () => this.selectCharset("." + c)), this._parser.registerEscHandler({ intermediates: "/", final: c }, () => this.selectCharset("/" + c));
    this._parser.registerEscHandler({ intermediates: "#", final: "8" }, () => this.screenAlignmentPattern()), this._parser.setErrorHandler((c) => (this._logService.error("Parsing error: ", c), c)), this._parser.registerDcsHandler({ intermediates: "$", final: "q" }, new Xi((c, d) => this.requestStatusString(c, d)));
  }
  getAttrData() {
    return this._curAttrData;
  }
  _preserveStack(e, i8, r8, n) {
    this._parseStack.paused = true, this._parseStack.cursorStartX = e, this._parseStack.cursorStartY = i8, this._parseStack.decodedLength = r8, this._parseStack.position = n;
  }
  _logSlowResolvingAsync(e) {
    this._logService.logLevel <= 3 && Promise.race([e, new Promise((i8, r8) => setTimeout(() => r8("#SLOW_TIMEOUT"), vl))]).catch((i8) => {
      if (i8 !== "#SLOW_TIMEOUT") throw i8;
      console.warn(`async parser handler taking longer than ${vl} ms`);
    });
  }
  _getCurrentLinkId() {
    return this._curAttrData.extended.urlId;
  }
  parse(e, i8) {
    let r8, n = this._activeBuffer.x, o2 = this._activeBuffer.y, l2 = 0, a = this._parseStack.paused;
    if (a) {
      if (r8 = this._parser.parse(this._parseBuffer, this._parseStack.decodedLength, i8)) return this._logSlowResolvingAsync(r8), r8;
      n = this._parseStack.cursorStartX, o2 = this._parseStack.cursorStartY, this._parseStack.paused = false, e.length > ut2 && (l2 = this._parseStack.position + ut2);
    }
    if (this._logService.logLevel <= 1 && this._logService.debug(`parsing data ${typeof e == "string" ? ` "${e}"` : ` "${Array.prototype.map.call(e, (c) => String.fromCharCode(c)).join("")}"`}`), this._logService.logLevel === 0 && this._logService.trace("parsing data (codes)", typeof e == "string" ? e.split("").map((c) => c.charCodeAt(0)) : e), this._parseBuffer.length < e.length && this._parseBuffer.length < ut2 && (this._parseBuffer = new Uint32Array(Math.min(e.length, ut2))), a || this._dirtyRowTracker.clearRange(), e.length > ut2) for (let c = l2; c < e.length; c += ut2) {
      let d = c + ut2 < e.length ? c + ut2 : e.length, _3 = typeof e == "string" ? this._stringDecoder.decode(e.substring(c, d), this._parseBuffer) : this._utf8Decoder.decode(e.subarray(c, d), this._parseBuffer);
      if (r8 = this._parser.parse(this._parseBuffer, _3)) return this._preserveStack(n, o2, _3, c), this._logSlowResolvingAsync(r8), r8;
    }
    else if (!a) {
      let c = typeof e == "string" ? this._stringDecoder.decode(e, this._parseBuffer) : this._utf8Decoder.decode(e, this._parseBuffer);
      if (r8 = this._parser.parse(this._parseBuffer, c)) return this._preserveStack(n, o2, c, 0), this._logSlowResolvingAsync(r8), r8;
    }
    (this._activeBuffer.x !== n || this._activeBuffer.y !== o2) && this._onCursorMove.fire();
    let u = this._dirtyRowTracker.end + (this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp), h2 = this._dirtyRowTracker.start + (this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
    h2 < this._bufferService.rows && this._onRequestRefreshRows.fire({ start: Math.min(h2, this._bufferService.rows - 1), end: Math.min(u, this._bufferService.rows - 1) });
  }
  print(e, i8, r8) {
    let n, o2, l2 = this._charsetService.charset, a = this._optionsService.rawOptions.screenReaderMode, u = this._bufferService.cols, h2 = this._coreService.decPrivateModes.wraparound, c = this._coreService.modes.insertMode, d = this._curAttrData, _3 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._activeBuffer.x && r8 - i8 > 0 && _3.getWidth(this._activeBuffer.x - 1) === 2 && _3.setCellFromCodepoint(this._activeBuffer.x - 1, 0, 1, d);
    let p = this._parser.precedingJoinState;
    for (let m2 = i8; m2 < r8; ++m2) {
      if (n = e[m2], n < 127 && l2) {
        let O2 = l2[String.fromCharCode(n)];
        O2 && (n = O2.charCodeAt(0));
      }
      let f = this._unicodeService.charProperties(n, p);
      o2 = Ae2.extractWidth(f);
      let A2 = Ae2.extractShouldJoin(f), R = A2 ? Ae2.extractWidth(p) : 0;
      if (p = f, a && this._onA11yChar.fire(Ce(n)), this._getCurrentLinkId() && this._oscLinkService.addLineToLink(this._getCurrentLinkId(), this._activeBuffer.ybase + this._activeBuffer.y), this._activeBuffer.x + o2 - R > u) {
        if (h2) {
          let O2 = _3, I2 = this._activeBuffer.x - R;
          for (this._activeBuffer.x = R, this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData(), true)) : (this._activeBuffer.y >= this._bufferService.rows && (this._activeBuffer.y = this._bufferService.rows - 1), this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = true), _3 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y), R > 0 && _3 instanceof Ze && _3.copyCellsFrom(O2, I2, 0, R, false); I2 < u; ) O2.setCellFromCodepoint(I2++, 0, 1, d);
        } else if (this._activeBuffer.x = u - 1, o2 === 2) continue;
      }
      if (A2 && this._activeBuffer.x) {
        let O2 = _3.getWidth(this._activeBuffer.x - 1) ? 1 : 2;
        _3.addCodepointToCell(this._activeBuffer.x - O2, n, o2);
        for (let I2 = o2 - R; --I2 >= 0; ) _3.setCellFromCodepoint(this._activeBuffer.x++, 0, 0, d);
        continue;
      }
      if (c && (_3.insertCells(this._activeBuffer.x, o2 - R, this._activeBuffer.getNullCell(d)), _3.getWidth(u - 1) === 2 && _3.setCellFromCodepoint(u - 1, 0, 1, d)), _3.setCellFromCodepoint(this._activeBuffer.x++, n, o2, d), o2 > 0) for (; --o2; ) _3.setCellFromCodepoint(this._activeBuffer.x++, 0, 0, d);
    }
    this._parser.precedingJoinState = p, this._activeBuffer.x < u && r8 - i8 > 0 && _3.getWidth(this._activeBuffer.x) === 0 && !_3.hasContent(this._activeBuffer.x) && _3.setCellFromCodepoint(this._activeBuffer.x, 0, 1, d), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
  }
  registerCsiHandler(e, i8) {
    return e.final === "t" && !e.prefix && !e.intermediates ? this._parser.registerCsiHandler(e, (r8) => bl(r8.params[0], this._optionsService.rawOptions.windowOptions) ? i8(r8) : true) : this._parser.registerCsiHandler(e, i8);
  }
  registerDcsHandler(e, i8) {
    return this._parser.registerDcsHandler(e, new Xi(i8));
  }
  registerEscHandler(e, i8) {
    return this._parser.registerEscHandler(e, i8);
  }
  registerOscHandler(e, i8) {
    return this._parser.registerOscHandler(e, new pe(i8));
  }
  bell() {
    return this._onRequestBell.fire(), true;
  }
  lineFeed() {
    return this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._optionsService.rawOptions.convertEol && (this._activeBuffer.x = 0), this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData())) : this._activeBuffer.y >= this._bufferService.rows ? this._activeBuffer.y = this._bufferService.rows - 1 : this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = false, this._activeBuffer.x >= this._bufferService.cols && this._activeBuffer.x--, this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._onLineFeed.fire(), true;
  }
  carriageReturn() {
    return this._activeBuffer.x = 0, true;
  }
  backspace() {
    var _a2;
    if (!this._coreService.decPrivateModes.reverseWraparound) return this._restrictCursor(), this._activeBuffer.x > 0 && this._activeBuffer.x--, true;
    if (this._restrictCursor(this._bufferService.cols), this._activeBuffer.x > 0) this._activeBuffer.x--;
    else if (this._activeBuffer.x === 0 && this._activeBuffer.y > this._activeBuffer.scrollTop && this._activeBuffer.y <= this._activeBuffer.scrollBottom && ((_a2 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y)) == null ? void 0 : _a2.isWrapped)) {
      this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = false, this._activeBuffer.y--, this._activeBuffer.x = this._bufferService.cols - 1;
      let e = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
      e.hasWidth(this._activeBuffer.x) && !e.hasContent(this._activeBuffer.x) && this._activeBuffer.x--;
    }
    return this._restrictCursor(), true;
  }
  tab() {
    if (this._activeBuffer.x >= this._bufferService.cols) return true;
    let e = this._activeBuffer.x;
    return this._activeBuffer.x = this._activeBuffer.nextStop(), this._optionsService.rawOptions.screenReaderMode && this._onA11yTab.fire(this._activeBuffer.x - e), true;
  }
  shiftOut() {
    return this._charsetService.setgLevel(1), true;
  }
  shiftIn() {
    return this._charsetService.setgLevel(0), true;
  }
  _restrictCursor(e = this._bufferService.cols - 1) {
    this._activeBuffer.x = Math.min(e, Math.max(0, this._activeBuffer.x)), this._activeBuffer.y = this._coreService.decPrivateModes.origin ? Math.min(this._activeBuffer.scrollBottom, Math.max(this._activeBuffer.scrollTop, this._activeBuffer.y)) : Math.min(this._bufferService.rows - 1, Math.max(0, this._activeBuffer.y)), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
  }
  _setCursor(e, i8) {
    this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._coreService.decPrivateModes.origin ? (this._activeBuffer.x = e, this._activeBuffer.y = this._activeBuffer.scrollTop + i8) : (this._activeBuffer.x = e, this._activeBuffer.y = i8), this._restrictCursor(), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
  }
  _moveCursor(e, i8) {
    this._restrictCursor(), this._setCursor(this._activeBuffer.x + e, this._activeBuffer.y + i8);
  }
  cursorUp(e) {
    let i8 = this._activeBuffer.y - this._activeBuffer.scrollTop;
    return i8 >= 0 ? this._moveCursor(0, -Math.min(i8, e.params[0] || 1)) : this._moveCursor(0, -(e.params[0] || 1)), true;
  }
  cursorDown(e) {
    let i8 = this._activeBuffer.scrollBottom - this._activeBuffer.y;
    return i8 >= 0 ? this._moveCursor(0, Math.min(i8, e.params[0] || 1)) : this._moveCursor(0, e.params[0] || 1), true;
  }
  cursorForward(e) {
    return this._moveCursor(e.params[0] || 1, 0), true;
  }
  cursorBackward(e) {
    return this._moveCursor(-(e.params[0] || 1), 0), true;
  }
  cursorNextLine(e) {
    return this.cursorDown(e), this._activeBuffer.x = 0, true;
  }
  cursorPrecedingLine(e) {
    return this.cursorUp(e), this._activeBuffer.x = 0, true;
  }
  cursorCharAbsolute(e) {
    return this._setCursor((e.params[0] || 1) - 1, this._activeBuffer.y), true;
  }
  cursorPosition(e) {
    return this._setCursor(e.length >= 2 ? (e.params[1] || 1) - 1 : 0, (e.params[0] || 1) - 1), true;
  }
  charPosAbsolute(e) {
    return this._setCursor((e.params[0] || 1) - 1, this._activeBuffer.y), true;
  }
  hPositionRelative(e) {
    return this._moveCursor(e.params[0] || 1, 0), true;
  }
  linePosAbsolute(e) {
    return this._setCursor(this._activeBuffer.x, (e.params[0] || 1) - 1), true;
  }
  vPositionRelative(e) {
    return this._moveCursor(0, e.params[0] || 1), true;
  }
  hVPosition(e) {
    return this.cursorPosition(e), true;
  }
  tabClear(e) {
    let i8 = e.params[0];
    return i8 === 0 ? delete this._activeBuffer.tabs[this._activeBuffer.x] : i8 === 3 && (this._activeBuffer.tabs = {}), true;
  }
  cursorForwardTab(e) {
    if (this._activeBuffer.x >= this._bufferService.cols) return true;
    let i8 = e.params[0] || 1;
    for (; i8--; ) this._activeBuffer.x = this._activeBuffer.nextStop();
    return true;
  }
  cursorBackwardTab(e) {
    if (this._activeBuffer.x >= this._bufferService.cols) return true;
    let i8 = e.params[0] || 1;
    for (; i8--; ) this._activeBuffer.x = this._activeBuffer.prevStop();
    return true;
  }
  selectProtected(e) {
    let i8 = e.params[0];
    return i8 === 1 && (this._curAttrData.bg |= 536870912), (i8 === 2 || i8 === 0) && (this._curAttrData.bg &= -536870913), true;
  }
  _eraseInBufferLine(e, i8, r8, n = false, o2 = false) {
    let l2 = this._activeBuffer.lines.get(this._activeBuffer.ybase + e);
    l2.replaceCells(i8, r8, this._activeBuffer.getNullCell(this._eraseAttrData()), o2), n && (l2.isWrapped = false);
  }
  _resetBufferLine(e, i8 = false) {
    let r8 = this._activeBuffer.lines.get(this._activeBuffer.ybase + e);
    r8 && (r8.fill(this._activeBuffer.getNullCell(this._eraseAttrData()), i8), this._bufferService.buffer.clearMarkers(this._activeBuffer.ybase + e), r8.isWrapped = false);
  }
  eraseInDisplay(e, i8 = false) {
    var _a2;
    this._restrictCursor(this._bufferService.cols);
    let r8;
    switch (e.params[0]) {
      case 0:
        for (r8 = this._activeBuffer.y, this._dirtyRowTracker.markDirty(r8), this._eraseInBufferLine(r8++, this._activeBuffer.x, this._bufferService.cols, this._activeBuffer.x === 0, i8); r8 < this._bufferService.rows; r8++) this._resetBufferLine(r8, i8);
        this._dirtyRowTracker.markDirty(r8);
        break;
      case 1:
        for (r8 = this._activeBuffer.y, this._dirtyRowTracker.markDirty(r8), this._eraseInBufferLine(r8, 0, this._activeBuffer.x + 1, true, i8), this._activeBuffer.x + 1 >= this._bufferService.cols && (this._activeBuffer.lines.get(r8 + 1).isWrapped = false); r8--; ) this._resetBufferLine(r8, i8);
        this._dirtyRowTracker.markDirty(0);
        break;
      case 2:
        if (this._optionsService.rawOptions.scrollOnEraseInDisplay) {
          for (r8 = this._bufferService.rows, this._dirtyRowTracker.markRangeDirty(0, r8 - 1); r8-- && !((_a2 = this._activeBuffer.lines.get(this._activeBuffer.ybase + r8)) == null ? void 0 : _a2.getTrimmedLength()); ) ;
          for (; r8 >= 0; r8--) this._bufferService.scroll(this._eraseAttrData());
        } else {
          for (r8 = this._bufferService.rows, this._dirtyRowTracker.markDirty(r8 - 1); r8--; ) this._resetBufferLine(r8, i8);
          this._dirtyRowTracker.markDirty(0);
        }
        break;
      case 3:
        let n = this._activeBuffer.lines.length - this._bufferService.rows;
        n > 0 && (this._activeBuffer.lines.trimStart(n), this._activeBuffer.ybase = Math.max(this._activeBuffer.ybase - n, 0), this._activeBuffer.ydisp = Math.max(this._activeBuffer.ydisp - n, 0), this._onScroll.fire(0));
        break;
    }
    return true;
  }
  eraseInLine(e, i8 = false) {
    switch (this._restrictCursor(this._bufferService.cols), e.params[0]) {
      case 0:
        this._eraseInBufferLine(this._activeBuffer.y, this._activeBuffer.x, this._bufferService.cols, this._activeBuffer.x === 0, i8);
        break;
      case 1:
        this._eraseInBufferLine(this._activeBuffer.y, 0, this._activeBuffer.x + 1, false, i8);
        break;
      case 2:
        this._eraseInBufferLine(this._activeBuffer.y, 0, this._bufferService.cols, true, i8);
        break;
    }
    return this._dirtyRowTracker.markDirty(this._activeBuffer.y), true;
  }
  insertLines(e) {
    this._restrictCursor();
    let i8 = e.params[0] || 1;
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let r8 = this._activeBuffer.ybase + this._activeBuffer.y, n = this._bufferService.rows - 1 - this._activeBuffer.scrollBottom, o2 = this._bufferService.rows - 1 + this._activeBuffer.ybase - n + 1;
    for (; i8--; ) this._activeBuffer.lines.splice(o2 - 1, 1), this._activeBuffer.lines.splice(r8, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.y, this._activeBuffer.scrollBottom), this._activeBuffer.x = 0, true;
  }
  deleteLines(e) {
    this._restrictCursor();
    let i8 = e.params[0] || 1;
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let r8 = this._activeBuffer.ybase + this._activeBuffer.y, n;
    for (n = this._bufferService.rows - 1 - this._activeBuffer.scrollBottom, n = this._bufferService.rows - 1 + this._activeBuffer.ybase - n; i8--; ) this._activeBuffer.lines.splice(r8, 1), this._activeBuffer.lines.splice(n, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.y, this._activeBuffer.scrollBottom), this._activeBuffer.x = 0, true;
  }
  insertChars(e) {
    this._restrictCursor();
    let i8 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    return i8 && (i8.insertCells(this._activeBuffer.x, e.params[0] || 1, this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
  }
  deleteChars(e) {
    this._restrictCursor();
    let i8 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    return i8 && (i8.deleteCells(this._activeBuffer.x, e.params[0] || 1, this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
  }
  scrollUp(e) {
    let i8 = e.params[0] || 1;
    for (; i8--; ) this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollTop, 1), this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollBottom, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  scrollDown(e) {
    let i8 = e.params[0] || 1;
    for (; i8--; ) this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollBottom, 1), this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollTop, 0, this._activeBuffer.getBlankLine(X));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  scrollLeft(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let i8 = e.params[0] || 1;
    for (let r8 = this._activeBuffer.scrollTop; r8 <= this._activeBuffer.scrollBottom; ++r8) {
      let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r8);
      n.deleteCells(0, i8, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  scrollRight(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let i8 = e.params[0] || 1;
    for (let r8 = this._activeBuffer.scrollTop; r8 <= this._activeBuffer.scrollBottom; ++r8) {
      let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r8);
      n.insertCells(0, i8, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  insertColumns(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let i8 = e.params[0] || 1;
    for (let r8 = this._activeBuffer.scrollTop; r8 <= this._activeBuffer.scrollBottom; ++r8) {
      let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r8);
      n.insertCells(this._activeBuffer.x, i8, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  deleteColumns(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let i8 = e.params[0] || 1;
    for (let r8 = this._activeBuffer.scrollTop; r8 <= this._activeBuffer.scrollBottom; ++r8) {
      let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r8);
      n.deleteCells(this._activeBuffer.x, i8, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  eraseChars(e) {
    this._restrictCursor();
    let i8 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    return i8 && (i8.replaceCells(this._activeBuffer.x, this._activeBuffer.x + (e.params[0] || 1), this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
  }
  repeatPrecedingCharacter(e) {
    let i8 = this._parser.precedingJoinState;
    if (!i8) return true;
    let r8 = e.params[0] || 1, n = Ae2.extractWidth(i8), o2 = this._activeBuffer.x - n, a = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).getString(o2), u = new Uint32Array(a.length * r8), h2 = 0;
    for (let d = 0; d < a.length; ) {
      let _3 = a.codePointAt(d) || 0;
      u[h2++] = _3, d += _3 > 65535 ? 2 : 1;
    }
    let c = h2;
    for (let d = 1; d < r8; ++d) u.copyWithin(c, 0, h2), c += h2;
    return this.print(u, 0, c), true;
  }
  sendDeviceAttributesPrimary(e) {
    return e.params[0] > 0 || (this._is("xterm") || this._is("rxvt-unicode") || this._is("screen") ? this._coreService.triggerDataEvent(b.ESC + "[?1;2c") : this._is("linux") && this._coreService.triggerDataEvent(b.ESC + "[?6c")), true;
  }
  sendDeviceAttributesSecondary(e) {
    return e.params[0] > 0 || (this._is("xterm") ? this._coreService.triggerDataEvent(b.ESC + "[>0;276;0c") : this._is("rxvt-unicode") ? this._coreService.triggerDataEvent(b.ESC + "[>85;95;0c") : this._is("linux") ? this._coreService.triggerDataEvent(e.params[0] + "c") : this._is("screen") && this._coreService.triggerDataEvent(b.ESC + "[>83;40003;0c")), true;
  }
  _is(e) {
    return (this._optionsService.rawOptions.termName + "").indexOf(e) === 0;
  }
  setMode(e) {
    for (let i8 = 0; i8 < e.length; i8++) switch (e.params[i8]) {
      case 4:
        this._coreService.modes.insertMode = true;
        break;
      case 20:
        this._optionsService.options.convertEol = true;
        break;
    }
    return true;
  }
  setModePrivate(e) {
    for (let i8 = 0; i8 < e.length; i8++) switch (e.params[i8]) {
      case 1:
        this._coreService.decPrivateModes.applicationCursorKeys = true;
        break;
      case 2:
        this._charsetService.setgCharset(0, Je), this._charsetService.setgCharset(1, Je), this._charsetService.setgCharset(2, Je), this._charsetService.setgCharset(3, Je);
        break;
      case 3:
        this._optionsService.rawOptions.windowOptions.setWinLines && (this._bufferService.resize(132, this._bufferService.rows), this._onRequestReset.fire());
        break;
      case 6:
        this._coreService.decPrivateModes.origin = true, this._setCursor(0, 0);
        break;
      case 7:
        this._coreService.decPrivateModes.wraparound = true;
        break;
      case 12:
        this._optionsService.options.cursorBlink = true;
        break;
      case 45:
        this._coreService.decPrivateModes.reverseWraparound = true;
        break;
      case 66:
        this._logService.debug("Serial port requested application keypad."), this._coreService.decPrivateModes.applicationKeypad = true, this._onRequestSyncScrollBar.fire();
        break;
      case 9:
        this._coreMouseService.activeProtocol = "X10";
        break;
      case 1e3:
        this._coreMouseService.activeProtocol = "VT200";
        break;
      case 1002:
        this._coreMouseService.activeProtocol = "DRAG";
        break;
      case 1003:
        this._coreMouseService.activeProtocol = "ANY";
        break;
      case 1004:
        this._coreService.decPrivateModes.sendFocus = true, this._onRequestSendFocus.fire();
        break;
      case 1005:
        this._logService.debug("DECSET 1005 not supported (see #2507)");
        break;
      case 1006:
        this._coreMouseService.activeEncoding = "SGR";
        break;
      case 1015:
        this._logService.debug("DECSET 1015 not supported (see #2507)");
        break;
      case 1016:
        this._coreMouseService.activeEncoding = "SGR_PIXELS";
        break;
      case 25:
        this._coreService.isCursorHidden = false;
        break;
      case 1048:
        this.saveCursor();
        break;
      case 1049:
        this.saveCursor();
      case 47:
      case 1047:
        this._bufferService.buffers.activateAltBuffer(this._eraseAttrData()), this._coreService.isCursorInitialized = true, this._onRequestRefreshRows.fire(void 0), this._onRequestSyncScrollBar.fire();
        break;
      case 2004:
        this._coreService.decPrivateModes.bracketedPasteMode = true;
        break;
      case 2026:
        this._coreService.decPrivateModes.synchronizedOutput = true;
        break;
    }
    return true;
  }
  resetMode(e) {
    for (let i8 = 0; i8 < e.length; i8++) switch (e.params[i8]) {
      case 4:
        this._coreService.modes.insertMode = false;
        break;
      case 20:
        this._optionsService.options.convertEol = false;
        break;
    }
    return true;
  }
  resetModePrivate(e) {
    for (let i8 = 0; i8 < e.length; i8++) switch (e.params[i8]) {
      case 1:
        this._coreService.decPrivateModes.applicationCursorKeys = false;
        break;
      case 3:
        this._optionsService.rawOptions.windowOptions.setWinLines && (this._bufferService.resize(80, this._bufferService.rows), this._onRequestReset.fire());
        break;
      case 6:
        this._coreService.decPrivateModes.origin = false, this._setCursor(0, 0);
        break;
      case 7:
        this._coreService.decPrivateModes.wraparound = false;
        break;
      case 12:
        this._optionsService.options.cursorBlink = false;
        break;
      case 45:
        this._coreService.decPrivateModes.reverseWraparound = false;
        break;
      case 66:
        this._logService.debug("Switching back to normal keypad."), this._coreService.decPrivateModes.applicationKeypad = false, this._onRequestSyncScrollBar.fire();
        break;
      case 9:
      case 1e3:
      case 1002:
      case 1003:
        this._coreMouseService.activeProtocol = "NONE";
        break;
      case 1004:
        this._coreService.decPrivateModes.sendFocus = false;
        break;
      case 1005:
        this._logService.debug("DECRST 1005 not supported (see #2507)");
        break;
      case 1006:
        this._coreMouseService.activeEncoding = "DEFAULT";
        break;
      case 1015:
        this._logService.debug("DECRST 1015 not supported (see #2507)");
        break;
      case 1016:
        this._coreMouseService.activeEncoding = "DEFAULT";
        break;
      case 25:
        this._coreService.isCursorHidden = true;
        break;
      case 1048:
        this.restoreCursor();
        break;
      case 1049:
      case 47:
      case 1047:
        this._bufferService.buffers.activateNormalBuffer(), e.params[i8] === 1049 && this.restoreCursor(), this._coreService.isCursorInitialized = true, this._onRequestRefreshRows.fire(void 0), this._onRequestSyncScrollBar.fire();
        break;
      case 2004:
        this._coreService.decPrivateModes.bracketedPasteMode = false;
        break;
      case 2026:
        this._coreService.decPrivateModes.synchronizedOutput = false, this._onRequestRefreshRows.fire(void 0);
        break;
    }
    return true;
  }
  requestMode(e, i8) {
    let r8;
    ((P3) => (P3[P3.NOT_RECOGNIZED = 0] = "NOT_RECOGNIZED", P3[P3.SET = 1] = "SET", P3[P3.RESET = 2] = "RESET", P3[P3.PERMANENTLY_SET = 3] = "PERMANENTLY_SET", P3[P3.PERMANENTLY_RESET = 4] = "PERMANENTLY_RESET"))(r8 || (r8 = {}));
    let n = this._coreService.decPrivateModes, { activeProtocol: o2, activeEncoding: l2 } = this._coreMouseService, a = this._coreService, { buffers: u, cols: h2 } = this._bufferService, { active: c, alt: d } = u, _3 = this._optionsService.rawOptions, p = (A2, R) => (a.triggerDataEvent(`${b.ESC}[${i8 ? "" : "?"}${A2};${R}$y`), true), m2 = (A2) => A2 ? 1 : 2, f = e.params[0];
    return i8 ? f === 2 ? p(f, 4) : f === 4 ? p(f, m2(a.modes.insertMode)) : f === 12 ? p(f, 3) : f === 20 ? p(f, m2(_3.convertEol)) : p(f, 0) : f === 1 ? p(f, m2(n.applicationCursorKeys)) : f === 3 ? p(f, _3.windowOptions.setWinLines ? h2 === 80 ? 2 : h2 === 132 ? 1 : 0 : 0) : f === 6 ? p(f, m2(n.origin)) : f === 7 ? p(f, m2(n.wraparound)) : f === 8 ? p(f, 3) : f === 9 ? p(f, m2(o2 === "X10")) : f === 12 ? p(f, m2(_3.cursorBlink)) : f === 25 ? p(f, m2(!a.isCursorHidden)) : f === 45 ? p(f, m2(n.reverseWraparound)) : f === 66 ? p(f, m2(n.applicationKeypad)) : f === 67 ? p(f, 4) : f === 1e3 ? p(f, m2(o2 === "VT200")) : f === 1002 ? p(f, m2(o2 === "DRAG")) : f === 1003 ? p(f, m2(o2 === "ANY")) : f === 1004 ? p(f, m2(n.sendFocus)) : f === 1005 ? p(f, 4) : f === 1006 ? p(f, m2(l2 === "SGR")) : f === 1015 ? p(f, 4) : f === 1016 ? p(f, m2(l2 === "SGR_PIXELS")) : f === 1048 ? p(f, 1) : f === 47 || f === 1047 || f === 1049 ? p(f, m2(c === d)) : f === 2004 ? p(f, m2(n.bracketedPasteMode)) : f === 2026 ? p(f, m2(n.synchronizedOutput)) : p(f, 0);
  }
  _updateAttrColor(e, i8, r8, n, o2) {
    return i8 === 2 ? (e |= 50331648, e &= -16777216, e |= De3.fromColorRGB([r8, n, o2])) : i8 === 5 && (e &= -50331904, e |= 33554432 | r8 & 255), e;
  }
  _extractColor(e, i8, r8) {
    let n = [0, 0, -1, 0, 0, 0], o2 = 0, l2 = 0;
    do {
      if (n[l2 + o2] = e.params[i8 + l2], e.hasSubParams(i8 + l2)) {
        let a = e.getSubParams(i8 + l2), u = 0;
        do
          n[1] === 5 && (o2 = 1), n[l2 + u + 1 + o2] = a[u];
        while (++u < a.length && u + l2 + 1 + o2 < n.length);
        break;
      }
      if (n[1] === 5 && l2 + o2 >= 2 || n[1] === 2 && l2 + o2 >= 5) break;
      n[1] && (o2 = 1);
    } while (++l2 + i8 < e.length && l2 + o2 < n.length);
    for (let a = 2; a < n.length; ++a) n[a] === -1 && (n[a] = 0);
    switch (n[0]) {
      case 38:
        r8.fg = this._updateAttrColor(r8.fg, n[1], n[3], n[4], n[5]);
        break;
      case 48:
        r8.bg = this._updateAttrColor(r8.bg, n[1], n[3], n[4], n[5]);
        break;
      case 58:
        r8.extended = r8.extended.clone(), r8.extended.underlineColor = this._updateAttrColor(r8.extended.underlineColor, n[1], n[3], n[4], n[5]);
    }
    return l2;
  }
  _processUnderline(e, i8) {
    i8.extended = i8.extended.clone(), (!~e || e > 5) && (e = 1), i8.extended.underlineStyle = e, i8.fg |= 268435456, e === 0 && (i8.fg &= -268435457), i8.updateExtended();
  }
  _processSGR0(e) {
    e.fg = X.fg, e.bg = X.bg, e.extended = e.extended.clone(), e.extended.underlineStyle = 0, e.extended.underlineColor &= -67108864, e.updateExtended();
  }
  charAttributes(e) {
    if (e.length === 1 && e.params[0] === 0) return this._processSGR0(this._curAttrData), true;
    let i8 = e.length, r8, n = this._curAttrData;
    for (let o2 = 0; o2 < i8; o2++) r8 = e.params[o2], r8 >= 30 && r8 <= 37 ? (n.fg &= -50331904, n.fg |= 16777216 | r8 - 30) : r8 >= 40 && r8 <= 47 ? (n.bg &= -50331904, n.bg |= 16777216 | r8 - 40) : r8 >= 90 && r8 <= 97 ? (n.fg &= -50331904, n.fg |= 16777216 | r8 - 90 | 8) : r8 >= 100 && r8 <= 107 ? (n.bg &= -50331904, n.bg |= 16777216 | r8 - 100 | 8) : r8 === 0 ? this._processSGR0(n) : r8 === 1 ? n.fg |= 134217728 : r8 === 3 ? n.bg |= 67108864 : r8 === 4 ? (n.fg |= 268435456, this._processUnderline(e.hasSubParams(o2) ? e.getSubParams(o2)[0] : 1, n)) : r8 === 5 ? n.fg |= 536870912 : r8 === 7 ? n.fg |= 67108864 : r8 === 8 ? n.fg |= 1073741824 : r8 === 9 ? n.fg |= 2147483648 : r8 === 2 ? n.bg |= 134217728 : r8 === 21 ? this._processUnderline(2, n) : r8 === 22 ? (n.fg &= -134217729, n.bg &= -134217729) : r8 === 23 ? n.bg &= -67108865 : r8 === 24 ? (n.fg &= -268435457, this._processUnderline(0, n)) : r8 === 25 ? n.fg &= -536870913 : r8 === 27 ? n.fg &= -67108865 : r8 === 28 ? n.fg &= -1073741825 : r8 === 29 ? n.fg &= 2147483647 : r8 === 39 ? (n.fg &= -67108864, n.fg |= X.fg & 16777215) : r8 === 49 ? (n.bg &= -67108864, n.bg |= X.bg & 16777215) : r8 === 38 || r8 === 48 || r8 === 58 ? o2 += this._extractColor(e, o2, n) : r8 === 53 ? n.bg |= 1073741824 : r8 === 55 ? n.bg &= -1073741825 : r8 === 59 ? (n.extended = n.extended.clone(), n.extended.underlineColor = -1, n.updateExtended()) : r8 === 100 ? (n.fg &= -67108864, n.fg |= X.fg & 16777215, n.bg &= -67108864, n.bg |= X.bg & 16777215) : this._logService.debug("Unknown SGR attribute: %d.", r8);
    return true;
  }
  deviceStatus(e) {
    switch (e.params[0]) {
      case 5:
        this._coreService.triggerDataEvent(`${b.ESC}[0n`);
        break;
      case 6:
        let i8 = this._activeBuffer.y + 1, r8 = this._activeBuffer.x + 1;
        this._coreService.triggerDataEvent(`${b.ESC}[${i8};${r8}R`);
        break;
    }
    return true;
  }
  deviceStatusPrivate(e) {
    switch (e.params[0]) {
      case 6:
        let i8 = this._activeBuffer.y + 1, r8 = this._activeBuffer.x + 1;
        this._coreService.triggerDataEvent(`${b.ESC}[?${i8};${r8}R`);
        break;
    }
    return true;
  }
  softReset(e) {
    return this._coreService.isCursorHidden = false, this._onRequestSyncScrollBar.fire(), this._activeBuffer.scrollTop = 0, this._activeBuffer.scrollBottom = this._bufferService.rows - 1, this._curAttrData = X.clone(), this._coreService.reset(), this._charsetService.reset(), this._activeBuffer.savedX = 0, this._activeBuffer.savedY = this._activeBuffer.ybase, this._activeBuffer.savedCurAttrData.fg = this._curAttrData.fg, this._activeBuffer.savedCurAttrData.bg = this._curAttrData.bg, this._activeBuffer.savedCharset = this._charsetService.charset, this._coreService.decPrivateModes.origin = false, true;
  }
  setCursorStyle(e) {
    let i8 = e.length === 0 ? 1 : e.params[0];
    if (i8 === 0) this._coreService.decPrivateModes.cursorStyle = void 0, this._coreService.decPrivateModes.cursorBlink = void 0;
    else {
      switch (i8) {
        case 1:
        case 2:
          this._coreService.decPrivateModes.cursorStyle = "block";
          break;
        case 3:
        case 4:
          this._coreService.decPrivateModes.cursorStyle = "underline";
          break;
        case 5:
        case 6:
          this._coreService.decPrivateModes.cursorStyle = "bar";
          break;
      }
      let r8 = i8 % 2 === 1;
      this._coreService.decPrivateModes.cursorBlink = r8;
    }
    return true;
  }
  setScrollRegion(e) {
    let i8 = e.params[0] || 1, r8;
    return (e.length < 2 || (r8 = e.params[1]) > this._bufferService.rows || r8 === 0) && (r8 = this._bufferService.rows), r8 > i8 && (this._activeBuffer.scrollTop = i8 - 1, this._activeBuffer.scrollBottom = r8 - 1, this._setCursor(0, 0)), true;
  }
  windowOptions(e) {
    if (!bl(e.params[0], this._optionsService.rawOptions.windowOptions)) return true;
    let i8 = e.length > 1 ? e.params[1] : 0;
    switch (e.params[0]) {
      case 14:
        i8 !== 2 && this._onRequestWindowsOptionsReport.fire(0);
        break;
      case 16:
        this._onRequestWindowsOptionsReport.fire(1);
        break;
      case 18:
        this._bufferService && this._coreService.triggerDataEvent(`${b.ESC}[8;${this._bufferService.rows};${this._bufferService.cols}t`);
        break;
      case 22:
        (i8 === 0 || i8 === 2) && (this._windowTitleStack.push(this._windowTitle), this._windowTitleStack.length > _l && this._windowTitleStack.shift()), (i8 === 0 || i8 === 1) && (this._iconNameStack.push(this._iconName), this._iconNameStack.length > _l && this._iconNameStack.shift());
        break;
      case 23:
        (i8 === 0 || i8 === 2) && this._windowTitleStack.length && this.setTitle(this._windowTitleStack.pop()), (i8 === 0 || i8 === 1) && this._iconNameStack.length && this.setIconName(this._iconNameStack.pop());
        break;
    }
    return true;
  }
  saveCursor(e) {
    return this._activeBuffer.savedX = this._activeBuffer.x, this._activeBuffer.savedY = this._activeBuffer.ybase + this._activeBuffer.y, this._activeBuffer.savedCurAttrData.fg = this._curAttrData.fg, this._activeBuffer.savedCurAttrData.bg = this._curAttrData.bg, this._activeBuffer.savedCharset = this._charsetService.charset, true;
  }
  restoreCursor(e) {
    return this._activeBuffer.x = this._activeBuffer.savedX || 0, this._activeBuffer.y = Math.max(this._activeBuffer.savedY - this._activeBuffer.ybase, 0), this._curAttrData.fg = this._activeBuffer.savedCurAttrData.fg, this._curAttrData.bg = this._activeBuffer.savedCurAttrData.bg, this._charsetService.charset = this._savedCharset, this._activeBuffer.savedCharset && (this._charsetService.charset = this._activeBuffer.savedCharset), this._restrictCursor(), true;
  }
  setTitle(e) {
    return this._windowTitle = e, this._onTitleChange.fire(e), true;
  }
  setIconName(e) {
    return this._iconName = e, true;
  }
  setOrReportIndexedColor(e) {
    let i8 = [], r8 = e.split(";");
    for (; r8.length > 1; ) {
      let n = r8.shift(), o2 = r8.shift();
      if (/^\d+$/.exec(n)) {
        let l2 = parseInt(n);
        if (Sl(l2)) if (o2 === "?") i8.push({ type: 0, index: l2 });
        else {
          let a = Ws(o2);
          a && i8.push({ type: 1, index: l2, color: a });
        }
      }
    }
    return i8.length && this._onColor.fire(i8), true;
  }
  setHyperlink(e) {
    let i8 = e.indexOf(";");
    if (i8 === -1) return true;
    let r8 = e.slice(0, i8).trim(), n = e.slice(i8 + 1);
    return n ? this._createHyperlink(r8, n) : r8.trim() ? false : this._finishHyperlink();
  }
  _createHyperlink(e, i8) {
    this._getCurrentLinkId() && this._finishHyperlink();
    let r8 = e.split(":"), n, o2 = r8.findIndex((l2) => l2.startsWith("id="));
    return o2 !== -1 && (n = r8[o2].slice(3) || void 0), this._curAttrData.extended = this._curAttrData.extended.clone(), this._curAttrData.extended.urlId = this._oscLinkService.registerLink({ id: n, uri: i8 }), this._curAttrData.updateExtended(), true;
  }
  _finishHyperlink() {
    return this._curAttrData.extended = this._curAttrData.extended.clone(), this._curAttrData.extended.urlId = 0, this._curAttrData.updateExtended(), true;
  }
  _setOrReportSpecialColor(e, i8) {
    let r8 = e.split(";");
    for (let n = 0; n < r8.length && !(i8 >= this._specialColors.length); ++n, ++i8) if (r8[n] === "?") this._onColor.fire([{ type: 0, index: this._specialColors[i8] }]);
    else {
      let o2 = Ws(r8[n]);
      o2 && this._onColor.fire([{ type: 1, index: this._specialColors[i8], color: o2 }]);
    }
    return true;
  }
  setOrReportFgColor(e) {
    return this._setOrReportSpecialColor(e, 0);
  }
  setOrReportBgColor(e) {
    return this._setOrReportSpecialColor(e, 1);
  }
  setOrReportCursorColor(e) {
    return this._setOrReportSpecialColor(e, 2);
  }
  restoreIndexedColor(e) {
    if (!e) return this._onColor.fire([{ type: 2 }]), true;
    let i8 = [], r8 = e.split(";");
    for (let n = 0; n < r8.length; ++n) if (/^\d+$/.exec(r8[n])) {
      let o2 = parseInt(r8[n]);
      Sl(o2) && i8.push({ type: 2, index: o2 });
    }
    return i8.length && this._onColor.fire(i8), true;
  }
  restoreFgColor(e) {
    return this._onColor.fire([{ type: 2, index: 256 }]), true;
  }
  restoreBgColor(e) {
    return this._onColor.fire([{ type: 2, index: 257 }]), true;
  }
  restoreCursorColor(e) {
    return this._onColor.fire([{ type: 2, index: 258 }]), true;
  }
  nextLine() {
    return this._activeBuffer.x = 0, this.index(), true;
  }
  keypadApplicationMode() {
    return this._logService.debug("Serial port requested application keypad."), this._coreService.decPrivateModes.applicationKeypad = true, this._onRequestSyncScrollBar.fire(), true;
  }
  keypadNumericMode() {
    return this._logService.debug("Switching back to normal keypad."), this._coreService.decPrivateModes.applicationKeypad = false, this._onRequestSyncScrollBar.fire(), true;
  }
  selectDefaultCharset() {
    return this._charsetService.setgLevel(0), this._charsetService.setgCharset(0, Je), true;
  }
  selectCharset(e) {
    return e.length !== 2 ? (this.selectDefaultCharset(), true) : (e[0] === "/" || this._charsetService.setgCharset(mc[e[0]], ne[e[1]] || Je), true);
  }
  index() {
    return this._restrictCursor(), this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData())) : this._activeBuffer.y >= this._bufferService.rows && (this._activeBuffer.y = this._bufferService.rows - 1), this._restrictCursor(), true;
  }
  tabSet() {
    return this._activeBuffer.tabs[this._activeBuffer.x] = true, true;
  }
  reverseIndex() {
    if (this._restrictCursor(), this._activeBuffer.y === this._activeBuffer.scrollTop) {
      let e = this._activeBuffer.scrollBottom - this._activeBuffer.scrollTop;
      this._activeBuffer.lines.shiftElements(this._activeBuffer.ybase + this._activeBuffer.y, e, 1), this._activeBuffer.lines.set(this._activeBuffer.ybase + this._activeBuffer.y, this._activeBuffer.getBlankLine(this._eraseAttrData())), this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom);
    } else this._activeBuffer.y--, this._restrictCursor();
    return true;
  }
  fullReset() {
    return this._parser.reset(), this._onRequestReset.fire(), true;
  }
  reset() {
    this._curAttrData = X.clone(), this._eraseAttrDataInternal = X.clone();
  }
  _eraseAttrData() {
    return this._eraseAttrDataInternal.bg &= -67108864, this._eraseAttrDataInternal.bg |= this._curAttrData.bg & 67108863, this._eraseAttrDataInternal;
  }
  setgLevel(e) {
    return this._charsetService.setgLevel(e), true;
  }
  screenAlignmentPattern() {
    let e = new q();
    e.content = 1 << 22 | 69, e.fg = this._curAttrData.fg, e.bg = this._curAttrData.bg, this._setCursor(0, 0);
    for (let i8 = 0; i8 < this._bufferService.rows; ++i8) {
      let r8 = this._activeBuffer.ybase + this._activeBuffer.y + i8, n = this._activeBuffer.lines.get(r8);
      n && (n.fill(e), n.isWrapped = false);
    }
    return this._dirtyRowTracker.markAllDirty(), this._setCursor(0, 0), true;
  }
  requestStatusString(e, i8) {
    let r8 = (a) => (this._coreService.triggerDataEvent(`${b.ESC}${a}${b.ESC}\\`), true), n = this._bufferService.buffer, o2 = this._optionsService.rawOptions, l2 = { block: 2, underline: 4, bar: 6 };
    return r8(e === '"q' ? `P1$r${this._curAttrData.isProtected() ? 1 : 0}"q` : e === '"p' ? 'P1$r61;1"p' : e === "r" ? `P1$r${n.scrollTop + 1};${n.scrollBottom + 1}r` : e === "m" ? "P1$r0m" : e === " q" ? `P1$r${l2[o2.cursorStyle] - (o2.cursorBlink ? 1 : 0)} q` : "P0$r");
  }
  markRangeDirty(e, i8) {
    this._dirtyRowTracker.markRangeDirty(e, i8);
  }
}, Zi = class {
  constructor(t) {
    this._bufferService = t;
    this.clearRange();
  }
  clearRange() {
    this.start = this._bufferService.buffer.y, this.end = this._bufferService.buffer.y;
  }
  markDirty(t) {
    t < this.start ? this.start = t : t > this.end && (this.end = t);
  }
  markRangeDirty(t, e) {
    t > e && (gl = t, t = e, e = gl), t < this.start && (this.start = t), e > this.end && (this.end = e);
  }
  markAllDirty() {
    this.markRangeDirty(0, this._bufferService.rows - 1);
  }
};
Zi = M2([S(0, F2)], Zi);
function Sl(s15) {
  return 0 <= s15 && s15 < 256;
}
var _c = 5e7, El = 12, bc = 50, gn = class extends D2 {
  constructor(e) {
    super();
    this._action = e;
    this._writeBuffer = [];
    this._callbacks = [];
    this._pendingData = 0;
    this._bufferOffset = 0;
    this._isSyncWriting = false;
    this._syncCalls = 0;
    this._didUserInput = false;
    this._onWriteParsed = this._register(new v2());
    this.onWriteParsed = this._onWriteParsed.event;
  }
  handleUserInput() {
    this._didUserInput = true;
  }
  writeSync(e, i8) {
    if (i8 !== void 0 && this._syncCalls > i8) {
      this._syncCalls = 0;
      return;
    }
    if (this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(void 0), this._syncCalls++, this._isSyncWriting) return;
    this._isSyncWriting = true;
    let r8;
    for (; r8 = this._writeBuffer.shift(); ) {
      this._action(r8);
      let n = this._callbacks.shift();
      n && n();
    }
    this._pendingData = 0, this._bufferOffset = 2147483647, this._isSyncWriting = false, this._syncCalls = 0;
  }
  write(e, i8) {
    if (this._pendingData > _c) throw new Error("write data discarded, use flow control to avoid losing data");
    if (!this._writeBuffer.length) {
      if (this._bufferOffset = 0, this._didUserInput) {
        this._didUserInput = false, this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(i8), this._innerWrite();
        return;
      }
      setTimeout(() => this._innerWrite());
    }
    this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(i8);
  }
  _innerWrite(e = 0, i8 = true) {
    let r8 = e || performance.now();
    for (; this._writeBuffer.length > this._bufferOffset; ) {
      let n = this._writeBuffer[this._bufferOffset], o2 = this._action(n, i8);
      if (o2) {
        let a = (u) => performance.now() - r8 >= El ? setTimeout(() => this._innerWrite(0, u)) : this._innerWrite(r8, u);
        o2.catch((u) => (queueMicrotask(() => {
          throw u;
        }), Promise.resolve(false))).then(a);
        return;
      }
      let l2 = this._callbacks[this._bufferOffset];
      if (l2 && l2(), this._bufferOffset++, this._pendingData -= n.length, performance.now() - r8 >= El) break;
    }
    this._writeBuffer.length > this._bufferOffset ? (this._bufferOffset > bc && (this._writeBuffer = this._writeBuffer.slice(this._bufferOffset), this._callbacks = this._callbacks.slice(this._bufferOffset), this._bufferOffset = 0), setTimeout(() => this._innerWrite())) : (this._writeBuffer.length = 0, this._callbacks.length = 0, this._pendingData = 0, this._bufferOffset = 0), this._onWriteParsed.fire();
  }
};
var ui2 = class {
  constructor(t) {
    this._bufferService = t;
    this._nextId = 1;
    this._entriesWithId = /* @__PURE__ */ new Map();
    this._dataByLinkId = /* @__PURE__ */ new Map();
  }
  registerLink(t) {
    let e = this._bufferService.buffer;
    if (t.id === void 0) {
      let a = e.addMarker(e.ybase + e.y), u = { data: t, id: this._nextId++, lines: [a] };
      return a.onDispose(() => this._removeMarkerFromLink(u, a)), this._dataByLinkId.set(u.id, u), u.id;
    }
    let i8 = t, r8 = this._getEntryIdKey(i8), n = this._entriesWithId.get(r8);
    if (n) return this.addLineToLink(n.id, e.ybase + e.y), n.id;
    let o2 = e.addMarker(e.ybase + e.y), l2 = { id: this._nextId++, key: this._getEntryIdKey(i8), data: i8, lines: [o2] };
    return o2.onDispose(() => this._removeMarkerFromLink(l2, o2)), this._entriesWithId.set(l2.key, l2), this._dataByLinkId.set(l2.id, l2), l2.id;
  }
  addLineToLink(t, e) {
    let i8 = this._dataByLinkId.get(t);
    if (i8 && i8.lines.every((r8) => r8.line !== e)) {
      let r8 = this._bufferService.buffer.addMarker(e);
      i8.lines.push(r8), r8.onDispose(() => this._removeMarkerFromLink(i8, r8));
    }
  }
  getLinkData(t) {
    var _a2;
    return (_a2 = this._dataByLinkId.get(t)) == null ? void 0 : _a2.data;
  }
  _getEntryIdKey(t) {
    return `${t.id};;${t.uri}`;
  }
  _removeMarkerFromLink(t, e) {
    let i8 = t.lines.indexOf(e);
    i8 !== -1 && (t.lines.splice(i8, 1), t.lines.length === 0 && (t.data.id !== void 0 && this._entriesWithId.delete(t.key), this._dataByLinkId.delete(t.id)));
  }
};
ui2 = M2([S(0, F2)], ui2);
var Tl = false, Sn = class extends D2 {
  constructor(e) {
    super();
    this._windowsWrappingHeuristics = this._register(new ye());
    this._onBinary = this._register(new v2());
    this.onBinary = this._onBinary.event;
    this._onData = this._register(new v2());
    this.onData = this._onData.event;
    this._onLineFeed = this._register(new v2());
    this.onLineFeed = this._onLineFeed.event;
    this._onResize = this._register(new v2());
    this.onResize = this._onResize.event;
    this._onWriteParsed = this._register(new v2());
    this.onWriteParsed = this._onWriteParsed.event;
    this._onScroll = this._register(new v2());
    this._instantiationService = new ln(), this.optionsService = this._register(new dn(e)), this._instantiationService.setService(H2, this.optionsService), this._bufferService = this._register(this._instantiationService.createInstance(ni)), this._instantiationService.setService(F2, this._bufferService), this._logService = this._register(this._instantiationService.createInstance(ii)), this._instantiationService.setService(nr, this._logService), this.coreService = this._register(this._instantiationService.createInstance(li)), this._instantiationService.setService(ge, this.coreService), this.coreMouseService = this._register(this._instantiationService.createInstance(ai)), this._instantiationService.setService(rr, this.coreMouseService), this.unicodeService = this._register(this._instantiationService.createInstance(Ae2)), this._instantiationService.setService(Js, this.unicodeService), this._charsetService = this._instantiationService.createInstance(pn), this._instantiationService.setService(Zs, this._charsetService), this._oscLinkService = this._instantiationService.createInstance(ui2), this._instantiationService.setService(sr, this._oscLinkService), this._inputHandler = this._register(new vn(this._bufferService, this._charsetService, this.coreService, this._logService, this.optionsService, this._oscLinkService, this.coreMouseService, this.unicodeService)), this._register($.forward(this._inputHandler.onLineFeed, this._onLineFeed)), this._register(this._inputHandler), this._register($.forward(this._bufferService.onResize, this._onResize)), this._register($.forward(this.coreService.onData, this._onData)), this._register($.forward(this.coreService.onBinary, this._onBinary)), this._register(this.coreService.onRequestScrollToBottom(() => this.scrollToBottom(true))), this._register(this.coreService.onUserInput(() => this._writeBuffer.handleUserInput())), this._register(this.optionsService.onMultipleOptionChange(["windowsMode", "windowsPty"], () => this._handleWindowsPtyOptionChange())), this._register(this._bufferService.onScroll(() => {
      this._onScroll.fire({ position: this._bufferService.buffer.ydisp }), this._inputHandler.markRangeDirty(this._bufferService.buffer.scrollTop, this._bufferService.buffer.scrollBottom);
    })), this._writeBuffer = this._register(new gn((i8, r8) => this._inputHandler.parse(i8, r8))), this._register($.forward(this._writeBuffer.onWriteParsed, this._onWriteParsed));
  }
  get onScroll() {
    return this._onScrollApi || (this._onScrollApi = this._register(new v2()), this._onScroll.event((e) => {
      var _a2;
      (_a2 = this._onScrollApi) == null ? void 0 : _a2.fire(e.position);
    })), this._onScrollApi.event;
  }
  get cols() {
    return this._bufferService.cols;
  }
  get rows() {
    return this._bufferService.rows;
  }
  get buffers() {
    return this._bufferService.buffers;
  }
  get options() {
    return this.optionsService.options;
  }
  set options(e) {
    for (let i8 in e) this.optionsService.options[i8] = e[i8];
  }
  write(e, i8) {
    this._writeBuffer.write(e, i8);
  }
  writeSync(e, i8) {
    this._logService.logLevel <= 3 && !Tl && (this._logService.warn("writeSync is unreliable and will be removed soon."), Tl = true), this._writeBuffer.writeSync(e, i8);
  }
  input(e, i8 = true) {
    this.coreService.triggerDataEvent(e, i8);
  }
  resize(e, i8) {
    isNaN(e) || isNaN(i8) || (e = Math.max(e, ks), i8 = Math.max(i8, Cs), this._bufferService.resize(e, i8));
  }
  scroll(e, i8 = false) {
    this._bufferService.scroll(e, i8);
  }
  scrollLines(e, i8) {
    this._bufferService.scrollLines(e, i8);
  }
  scrollPages(e) {
    this.scrollLines(e * (this.rows - 1));
  }
  scrollToTop() {
    this.scrollLines(-this._bufferService.buffer.ydisp);
  }
  scrollToBottom(e) {
    this.scrollLines(this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
  }
  scrollToLine(e) {
    let i8 = e - this._bufferService.buffer.ydisp;
    i8 !== 0 && this.scrollLines(i8);
  }
  registerEscHandler(e, i8) {
    return this._inputHandler.registerEscHandler(e, i8);
  }
  registerDcsHandler(e, i8) {
    return this._inputHandler.registerDcsHandler(e, i8);
  }
  registerCsiHandler(e, i8) {
    return this._inputHandler.registerCsiHandler(e, i8);
  }
  registerOscHandler(e, i8) {
    return this._inputHandler.registerOscHandler(e, i8);
  }
  _setup() {
    this._handleWindowsPtyOptionChange();
  }
  reset() {
    this._inputHandler.reset(), this._bufferService.reset(), this._charsetService.reset(), this.coreService.reset(), this.coreMouseService.reset();
  }
  _handleWindowsPtyOptionChange() {
    let e = false, i8 = this.optionsService.rawOptions.windowsPty;
    i8 && i8.buildNumber !== void 0 && i8.buildNumber !== void 0 ? e = i8.backend === "conpty" && i8.buildNumber < 21376 : this.optionsService.rawOptions.windowsMode && (e = true), e ? this._enableWindowsWrappingHeuristics() : this._windowsWrappingHeuristics.clear();
  }
  _enableWindowsWrappingHeuristics() {
    if (!this._windowsWrappingHeuristics.value) {
      let e = [];
      e.push(this.onLineFeed(Bs.bind(null, this._bufferService))), e.push(this.registerCsiHandler({ final: "H" }, () => (Bs(this._bufferService), false))), this._windowsWrappingHeuristics.value = C3(() => {
        for (let i8 of e) i8.dispose();
      });
    }
  }
};
var gc = { 48: ["0", ")"], 49: ["1", "!"], 50: ["2", "@"], 51: ["3", "#"], 52: ["4", "$"], 53: ["5", "%"], 54: ["6", "^"], 55: ["7", "&"], 56: ["8", "*"], 57: ["9", "("], 186: [";", ":"], 187: ["=", "+"], 188: [",", "<"], 189: ["-", "_"], 190: [".", ">"], 191: ["/", "?"], 192: ["`", "~"], 219: ["[", "{"], 220: ["\\", "|"], 221: ["]", "}"], 222: ["'", '"'] };
function Il(s15, t, e, i8) {
  var _a2;
  let r8 = { type: 0, cancel: false, key: void 0 }, n = (s15.shiftKey ? 1 : 0) | (s15.altKey ? 2 : 0) | (s15.ctrlKey ? 4 : 0) | (s15.metaKey ? 8 : 0);
  switch (s15.keyCode) {
    case 0:
      s15.key === "UIKeyInputUpArrow" ? t ? r8.key = b.ESC + "OA" : r8.key = b.ESC + "[A" : s15.key === "UIKeyInputLeftArrow" ? t ? r8.key = b.ESC + "OD" : r8.key = b.ESC + "[D" : s15.key === "UIKeyInputRightArrow" ? t ? r8.key = b.ESC + "OC" : r8.key = b.ESC + "[C" : s15.key === "UIKeyInputDownArrow" && (t ? r8.key = b.ESC + "OB" : r8.key = b.ESC + "[B");
      break;
    case 8:
      r8.key = s15.ctrlKey ? "\b" : b.DEL, s15.altKey && (r8.key = b.ESC + r8.key);
      break;
    case 9:
      if (s15.shiftKey) {
        r8.key = b.ESC + "[Z";
        break;
      }
      r8.key = b.HT, r8.cancel = true;
      break;
    case 13:
      r8.key = s15.altKey ? b.ESC + b.CR : b.CR, r8.cancel = true;
      break;
    case 27:
      r8.key = b.ESC, s15.altKey && (r8.key = b.ESC + b.ESC), r8.cancel = true;
      break;
    case 37:
      if (s15.metaKey) break;
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "D" : t ? r8.key = b.ESC + "OD" : r8.key = b.ESC + "[D";
      break;
    case 39:
      if (s15.metaKey) break;
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "C" : t ? r8.key = b.ESC + "OC" : r8.key = b.ESC + "[C";
      break;
    case 38:
      if (s15.metaKey) break;
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "A" : t ? r8.key = b.ESC + "OA" : r8.key = b.ESC + "[A";
      break;
    case 40:
      if (s15.metaKey) break;
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "B" : t ? r8.key = b.ESC + "OB" : r8.key = b.ESC + "[B";
      break;
    case 45:
      !s15.shiftKey && !s15.ctrlKey && (r8.key = b.ESC + "[2~");
      break;
    case 46:
      n ? r8.key = b.ESC + "[3;" + (n + 1) + "~" : r8.key = b.ESC + "[3~";
      break;
    case 36:
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "H" : t ? r8.key = b.ESC + "OH" : r8.key = b.ESC + "[H";
      break;
    case 35:
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "F" : t ? r8.key = b.ESC + "OF" : r8.key = b.ESC + "[F";
      break;
    case 33:
      s15.shiftKey ? r8.type = 2 : s15.ctrlKey ? r8.key = b.ESC + "[5;" + (n + 1) + "~" : r8.key = b.ESC + "[5~";
      break;
    case 34:
      s15.shiftKey ? r8.type = 3 : s15.ctrlKey ? r8.key = b.ESC + "[6;" + (n + 1) + "~" : r8.key = b.ESC + "[6~";
      break;
    case 112:
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "P" : r8.key = b.ESC + "OP";
      break;
    case 113:
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "Q" : r8.key = b.ESC + "OQ";
      break;
    case 114:
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "R" : r8.key = b.ESC + "OR";
      break;
    case 115:
      n ? r8.key = b.ESC + "[1;" + (n + 1) + "S" : r8.key = b.ESC + "OS";
      break;
    case 116:
      n ? r8.key = b.ESC + "[15;" + (n + 1) + "~" : r8.key = b.ESC + "[15~";
      break;
    case 117:
      n ? r8.key = b.ESC + "[17;" + (n + 1) + "~" : r8.key = b.ESC + "[17~";
      break;
    case 118:
      n ? r8.key = b.ESC + "[18;" + (n + 1) + "~" : r8.key = b.ESC + "[18~";
      break;
    case 119:
      n ? r8.key = b.ESC + "[19;" + (n + 1) + "~" : r8.key = b.ESC + "[19~";
      break;
    case 120:
      n ? r8.key = b.ESC + "[20;" + (n + 1) + "~" : r8.key = b.ESC + "[20~";
      break;
    case 121:
      n ? r8.key = b.ESC + "[21;" + (n + 1) + "~" : r8.key = b.ESC + "[21~";
      break;
    case 122:
      n ? r8.key = b.ESC + "[23;" + (n + 1) + "~" : r8.key = b.ESC + "[23~";
      break;
    case 123:
      n ? r8.key = b.ESC + "[24;" + (n + 1) + "~" : r8.key = b.ESC + "[24~";
      break;
    default:
      if (s15.ctrlKey && !s15.shiftKey && !s15.altKey && !s15.metaKey) s15.keyCode >= 65 && s15.keyCode <= 90 ? r8.key = String.fromCharCode(s15.keyCode - 64) : s15.keyCode === 32 ? r8.key = b.NUL : s15.keyCode >= 51 && s15.keyCode <= 55 ? r8.key = String.fromCharCode(s15.keyCode - 51 + 27) : s15.keyCode === 56 ? r8.key = b.DEL : s15.keyCode === 219 ? r8.key = b.ESC : s15.keyCode === 220 ? r8.key = b.FS : s15.keyCode === 221 && (r8.key = b.GS);
      else if ((!e || i8) && s15.altKey && !s15.metaKey) {
        let l2 = (_a2 = gc[s15.keyCode]) == null ? void 0 : _a2[s15.shiftKey ? 1 : 0];
        if (l2) r8.key = b.ESC + l2;
        else if (s15.keyCode >= 65 && s15.keyCode <= 90) {
          let a = s15.ctrlKey ? s15.keyCode - 64 : s15.keyCode + 32, u = String.fromCharCode(a);
          s15.shiftKey && (u = u.toUpperCase()), r8.key = b.ESC + u;
        } else if (s15.keyCode === 32) r8.key = b.ESC + (s15.ctrlKey ? b.NUL : " ");
        else if (s15.key === "Dead" && s15.code.startsWith("Key")) {
          let a = s15.code.slice(3, 4);
          s15.shiftKey || (a = a.toLowerCase()), r8.key = b.ESC + a, r8.cancel = true;
        }
      } else e && !s15.altKey && !s15.ctrlKey && !s15.shiftKey && s15.metaKey ? s15.keyCode === 65 && (r8.type = 1) : s15.key && !s15.ctrlKey && !s15.altKey && !s15.metaKey && s15.keyCode >= 48 && s15.key.length === 1 ? r8.key = s15.key : s15.key && s15.ctrlKey && (s15.key === "_" && (r8.key = b.US), s15.key === "@" && (r8.key = b.NUL));
      break;
  }
  return r8;
}
var ee2 = 0, En = class {
  constructor(t) {
    this._getKey = t;
    this._array = [];
    this._insertedValues = [];
    this._flushInsertedTask = new Jt();
    this._isFlushingInserted = false;
    this._deletedIndices = [];
    this._flushDeletedTask = new Jt();
    this._isFlushingDeleted = false;
  }
  clear() {
    this._array.length = 0, this._insertedValues.length = 0, this._flushInsertedTask.clear(), this._isFlushingInserted = false, this._deletedIndices.length = 0, this._flushDeletedTask.clear(), this._isFlushingDeleted = false;
  }
  insert(t) {
    this._flushCleanupDeleted(), this._insertedValues.length === 0 && this._flushInsertedTask.enqueue(() => this._flushInserted()), this._insertedValues.push(t);
  }
  _flushInserted() {
    let t = this._insertedValues.sort((n, o2) => this._getKey(n) - this._getKey(o2)), e = 0, i8 = 0, r8 = new Array(this._array.length + this._insertedValues.length);
    for (let n = 0; n < r8.length; n++) i8 >= this._array.length || this._getKey(t[e]) <= this._getKey(this._array[i8]) ? (r8[n] = t[e], e++) : r8[n] = this._array[i8++];
    this._array = r8, this._insertedValues.length = 0;
  }
  _flushCleanupInserted() {
    !this._isFlushingInserted && this._insertedValues.length > 0 && this._flushInsertedTask.flush();
  }
  delete(t) {
    if (this._flushCleanupInserted(), this._array.length === 0) return false;
    let e = this._getKey(t);
    if (e === void 0 || (ee2 = this._search(e), ee2 === -1) || this._getKey(this._array[ee2]) !== e) return false;
    do
      if (this._array[ee2] === t) return this._deletedIndices.length === 0 && this._flushDeletedTask.enqueue(() => this._flushDeleted()), this._deletedIndices.push(ee2), true;
    while (++ee2 < this._array.length && this._getKey(this._array[ee2]) === e);
    return false;
  }
  _flushDeleted() {
    this._isFlushingDeleted = true;
    let t = this._deletedIndices.sort((n, o2) => n - o2), e = 0, i8 = new Array(this._array.length - t.length), r8 = 0;
    for (let n = 0; n < this._array.length; n++) t[e] === n ? e++ : i8[r8++] = this._array[n];
    this._array = i8, this._deletedIndices.length = 0, this._isFlushingDeleted = false;
  }
  _flushCleanupDeleted() {
    !this._isFlushingDeleted && this._deletedIndices.length > 0 && this._flushDeletedTask.flush();
  }
  *getKeyIterator(t) {
    if (this._flushCleanupInserted(), this._flushCleanupDeleted(), this._array.length !== 0 && (ee2 = this._search(t), !(ee2 < 0 || ee2 >= this._array.length) && this._getKey(this._array[ee2]) === t)) do
      yield this._array[ee2];
    while (++ee2 < this._array.length && this._getKey(this._array[ee2]) === t);
  }
  forEachByKey(t, e) {
    if (this._flushCleanupInserted(), this._flushCleanupDeleted(), this._array.length !== 0 && (ee2 = this._search(t), !(ee2 < 0 || ee2 >= this._array.length) && this._getKey(this._array[ee2]) === t)) do
      e(this._array[ee2]);
    while (++ee2 < this._array.length && this._getKey(this._array[ee2]) === t);
  }
  values() {
    return this._flushCleanupInserted(), this._flushCleanupDeleted(), [...this._array].values();
  }
  _search(t) {
    let e = 0, i8 = this._array.length - 1;
    for (; i8 >= e; ) {
      let r8 = e + i8 >> 1, n = this._getKey(this._array[r8]);
      if (n > t) i8 = r8 - 1;
      else if (n < t) e = r8 + 1;
      else {
        for (; r8 > 0 && this._getKey(this._array[r8 - 1]) === t; ) r8--;
        return r8;
      }
    }
    return e;
  }
};
var Us = 0, yl = 0, Tn = class extends D2 {
  constructor() {
    super();
    this._decorations = new En((e) => e == null ? void 0 : e.marker.line);
    this._onDecorationRegistered = this._register(new v2());
    this.onDecorationRegistered = this._onDecorationRegistered.event;
    this._onDecorationRemoved = this._register(new v2());
    this.onDecorationRemoved = this._onDecorationRemoved.event;
    this._register(C3(() => this.reset()));
  }
  get decorations() {
    return this._decorations.values();
  }
  registerDecoration(e) {
    if (e.marker.isDisposed) return;
    let i8 = new Ks(e);
    if (i8) {
      let r8 = i8.marker.onDispose(() => i8.dispose()), n = i8.onDispose(() => {
        n.dispose(), i8 && (this._decorations.delete(i8) && this._onDecorationRemoved.fire(i8), r8.dispose());
      });
      this._decorations.insert(i8), this._onDecorationRegistered.fire(i8);
    }
    return i8;
  }
  reset() {
    for (let e of this._decorations.values()) e.dispose();
    this._decorations.clear();
  }
  *getDecorationsAtCell(e, i8, r8) {
    let n = 0, o2 = 0;
    for (let l2 of this._decorations.getKeyIterator(i8)) n = l2.options.x ?? 0, o2 = n + (l2.options.width ?? 1), e >= n && e < o2 && (!r8 || (l2.options.layer ?? "bottom") === r8) && (yield l2);
  }
  forEachDecorationAtCell(e, i8, r8, n) {
    this._decorations.forEachByKey(i8, (o2) => {
      Us = o2.options.x ?? 0, yl = Us + (o2.options.width ?? 1), e >= Us && e < yl && (!r8 || (o2.options.layer ?? "bottom") === r8) && n(o2);
    });
  }
}, Ks = class extends Ee2 {
  constructor(e) {
    super();
    this.options = e;
    this.onRenderEmitter = this.add(new v2());
    this.onRender = this.onRenderEmitter.event;
    this._onDispose = this.add(new v2());
    this.onDispose = this._onDispose.event;
    this._cachedBg = null;
    this._cachedFg = null;
    this.marker = e.marker, this.options.overviewRulerOptions && !this.options.overviewRulerOptions.position && (this.options.overviewRulerOptions.position = "full");
  }
  get backgroundColorRGB() {
    return this._cachedBg === null && (this.options.backgroundColor ? this._cachedBg = z.toColor(this.options.backgroundColor) : this._cachedBg = void 0), this._cachedBg;
  }
  get foregroundColorRGB() {
    return this._cachedFg === null && (this.options.foregroundColor ? this._cachedFg = z.toColor(this.options.foregroundColor) : this._cachedFg = void 0), this._cachedFg;
  }
  dispose() {
    this._onDispose.fire(), super.dispose();
  }
};
var Sc = 1e3, In = class {
  constructor(t, e = Sc) {
    this._renderCallback = t;
    this._debounceThresholdMS = e;
    this._lastRefreshMs = 0;
    this._additionalRefreshRequested = false;
  }
  dispose() {
    this._refreshTimeoutID && clearTimeout(this._refreshTimeoutID);
  }
  refresh(t, e, i8) {
    this._rowCount = i8, t = t !== void 0 ? t : 0, e = e !== void 0 ? e : this._rowCount - 1, this._rowStart = this._rowStart !== void 0 ? Math.min(this._rowStart, t) : t, this._rowEnd = this._rowEnd !== void 0 ? Math.max(this._rowEnd, e) : e;
    let r8 = performance.now();
    if (r8 - this._lastRefreshMs >= this._debounceThresholdMS) this._lastRefreshMs = r8, this._innerRefresh();
    else if (!this._additionalRefreshRequested) {
      let n = r8 - this._lastRefreshMs, o2 = this._debounceThresholdMS - n;
      this._additionalRefreshRequested = true, this._refreshTimeoutID = window.setTimeout(() => {
        this._lastRefreshMs = performance.now(), this._innerRefresh(), this._additionalRefreshRequested = false, this._refreshTimeoutID = void 0;
      }, o2);
    }
  }
  _innerRefresh() {
    if (this._rowStart === void 0 || this._rowEnd === void 0 || this._rowCount === void 0) return;
    let t = Math.max(this._rowStart, 0), e = Math.min(this._rowEnd, this._rowCount - 1);
    this._rowStart = void 0, this._rowEnd = void 0, this._renderCallback(t, e);
  }
};
var xl = 20;
var Tt = class extends D2 {
  constructor(e, i8, r8, n) {
    super();
    this._terminal = e;
    this._coreBrowserService = r8;
    this._renderService = n;
    this._rowColumns = /* @__PURE__ */ new WeakMap();
    this._liveRegionLineCount = 0;
    this._charsToConsume = [];
    this._charsToAnnounce = "";
    let o2 = this._coreBrowserService.mainDocument;
    this._accessibilityContainer = o2.createElement("div"), this._accessibilityContainer.classList.add("xterm-accessibility"), this._rowContainer = o2.createElement("div"), this._rowContainer.setAttribute("role", "list"), this._rowContainer.classList.add("xterm-accessibility-tree"), this._rowElements = [];
    for (let l2 = 0; l2 < this._terminal.rows; l2++) this._rowElements[l2] = this._createAccessibilityTreeNode(), this._rowContainer.appendChild(this._rowElements[l2]);
    if (this._topBoundaryFocusListener = (l2) => this._handleBoundaryFocus(l2, 0), this._bottomBoundaryFocusListener = (l2) => this._handleBoundaryFocus(l2, 1), this._rowElements[0].addEventListener("focus", this._topBoundaryFocusListener), this._rowElements[this._rowElements.length - 1].addEventListener("focus", this._bottomBoundaryFocusListener), this._accessibilityContainer.appendChild(this._rowContainer), this._liveRegion = o2.createElement("div"), this._liveRegion.classList.add("live-region"), this._liveRegion.setAttribute("aria-live", "assertive"), this._accessibilityContainer.appendChild(this._liveRegion), this._liveRegionDebouncer = this._register(new In(this._renderRows.bind(this))), !this._terminal.element) throw new Error("Cannot enable accessibility before Terminal.open");
    this._terminal.element.insertAdjacentElement("afterbegin", this._accessibilityContainer), this._register(this._terminal.onResize((l2) => this._handleResize(l2.rows))), this._register(this._terminal.onRender((l2) => this._refreshRows(l2.start, l2.end))), this._register(this._terminal.onScroll(() => this._refreshRows())), this._register(this._terminal.onA11yChar((l2) => this._handleChar(l2))), this._register(this._terminal.onLineFeed(() => this._handleChar(`
`))), this._register(this._terminal.onA11yTab((l2) => this._handleTab(l2))), this._register(this._terminal.onKey((l2) => this._handleKey(l2.key))), this._register(this._terminal.onBlur(() => this._clearLiveRegion())), this._register(this._renderService.onDimensionsChange(() => this._refreshRowsDimensions())), this._register(L2(o2, "selectionchange", () => this._handleSelectionChange())), this._register(this._coreBrowserService.onDprChange(() => this._refreshRowsDimensions())), this._refreshRowsDimensions(), this._refreshRows(), this._register(C3(() => {
      this._accessibilityContainer.remove(), this._rowElements.length = 0;
    }));
  }
  _handleTab(e) {
    for (let i8 = 0; i8 < e; i8++) this._handleChar(" ");
  }
  _handleChar(e) {
    this._liveRegionLineCount < xl + 1 && (this._charsToConsume.length > 0 ? this._charsToConsume.shift() !== e && (this._charsToAnnounce += e) : this._charsToAnnounce += e, e === `
` && (this._liveRegionLineCount++, this._liveRegionLineCount === xl + 1 && (this._liveRegion.textContent += _i.get())));
  }
  _clearLiveRegion() {
    this._liveRegion.textContent = "", this._liveRegionLineCount = 0;
  }
  _handleKey(e) {
    this._clearLiveRegion(), new RegExp("\\p{Control}", "u").test(e) || this._charsToConsume.push(e);
  }
  _refreshRows(e, i8) {
    this._liveRegionDebouncer.refresh(e, i8, this._terminal.rows);
  }
  _renderRows(e, i8) {
    let r8 = this._terminal.buffer, n = r8.lines.length.toString();
    for (let o2 = e; o2 <= i8; o2++) {
      let l2 = r8.lines.get(r8.ydisp + o2), a = [], u = (l2 == null ? void 0 : l2.translateToString(true, void 0, void 0, a)) || "", h2 = (r8.ydisp + o2 + 1).toString(), c = this._rowElements[o2];
      c && (u.length === 0 ? (c.textContent = " ", this._rowColumns.set(c, [0, 1])) : (c.textContent = u, this._rowColumns.set(c, a)), c.setAttribute("aria-posinset", h2), c.setAttribute("aria-setsize", n), this._alignRowWidth(c));
    }
    this._announceCharacters();
  }
  _announceCharacters() {
    this._charsToAnnounce.length !== 0 && (this._liveRegion.textContent += this._charsToAnnounce, this._charsToAnnounce = "");
  }
  _handleBoundaryFocus(e, i8) {
    let r8 = e.target, n = this._rowElements[i8 === 0 ? 1 : this._rowElements.length - 2], o2 = r8.getAttribute("aria-posinset"), l2 = i8 === 0 ? "1" : `${this._terminal.buffer.lines.length}`;
    if (o2 === l2 || e.relatedTarget !== n) return;
    let a, u;
    if (i8 === 0 ? (a = r8, u = this._rowElements.pop(), this._rowContainer.removeChild(u)) : (a = this._rowElements.shift(), u = r8, this._rowContainer.removeChild(a)), a.removeEventListener("focus", this._topBoundaryFocusListener), u.removeEventListener("focus", this._bottomBoundaryFocusListener), i8 === 0) {
      let h2 = this._createAccessibilityTreeNode();
      this._rowElements.unshift(h2), this._rowContainer.insertAdjacentElement("afterbegin", h2);
    } else {
      let h2 = this._createAccessibilityTreeNode();
      this._rowElements.push(h2), this._rowContainer.appendChild(h2);
    }
    this._rowElements[0].addEventListener("focus", this._topBoundaryFocusListener), this._rowElements[this._rowElements.length - 1].addEventListener("focus", this._bottomBoundaryFocusListener), this._terminal.scrollLines(i8 === 0 ? -1 : 1), this._rowElements[i8 === 0 ? 1 : this._rowElements.length - 2].focus(), e.preventDefault(), e.stopImmediatePropagation();
  }
  _handleSelectionChange() {
    var _a2;
    if (this._rowElements.length === 0) return;
    let e = this._coreBrowserService.mainDocument.getSelection();
    if (!e) return;
    if (e.isCollapsed) {
      this._rowContainer.contains(e.anchorNode) && this._terminal.clearSelection();
      return;
    }
    if (!e.anchorNode || !e.focusNode) {
      console.error("anchorNode and/or focusNode are null");
      return;
    }
    let i8 = { node: e.anchorNode, offset: e.anchorOffset }, r8 = { node: e.focusNode, offset: e.focusOffset };
    if ((i8.node.compareDocumentPosition(r8.node) & Node.DOCUMENT_POSITION_PRECEDING || i8.node === r8.node && i8.offset > r8.offset) && ([i8, r8] = [r8, i8]), i8.node.compareDocumentPosition(this._rowElements[0]) & (Node.DOCUMENT_POSITION_CONTAINED_BY | Node.DOCUMENT_POSITION_FOLLOWING) && (i8 = { node: this._rowElements[0].childNodes[0], offset: 0 }), !this._rowContainer.contains(i8.node)) return;
    let n = this._rowElements.slice(-1)[0];
    if (r8.node.compareDocumentPosition(n) & (Node.DOCUMENT_POSITION_CONTAINED_BY | Node.DOCUMENT_POSITION_PRECEDING) && (r8 = { node: n, offset: ((_a2 = n.textContent) == null ? void 0 : _a2.length) ?? 0 }), !this._rowContainer.contains(r8.node)) return;
    let o2 = ({ node: u, offset: h2 }) => {
      let c = u instanceof Text ? u.parentNode : u, d = parseInt(c == null ? void 0 : c.getAttribute("aria-posinset"), 10) - 1;
      if (isNaN(d)) return console.warn("row is invalid. Race condition?"), null;
      let _3 = this._rowColumns.get(c);
      if (!_3) return console.warn("columns is null. Race condition?"), null;
      let p = h2 < _3.length ? _3[h2] : _3.slice(-1)[0] + 1;
      return p >= this._terminal.cols && (++d, p = 0), { row: d, column: p };
    }, l2 = o2(i8), a = o2(r8);
    if (!(!l2 || !a)) {
      if (l2.row > a.row || l2.row === a.row && l2.column >= a.column) throw new Error("invalid range");
      this._terminal.select(l2.column, l2.row, (a.row - l2.row) * this._terminal.cols - l2.column + a.column);
    }
  }
  _handleResize(e) {
    this._rowElements[this._rowElements.length - 1].removeEventListener("focus", this._bottomBoundaryFocusListener);
    for (let i8 = this._rowContainer.children.length; i8 < this._terminal.rows; i8++) this._rowElements[i8] = this._createAccessibilityTreeNode(), this._rowContainer.appendChild(this._rowElements[i8]);
    for (; this._rowElements.length > e; ) this._rowContainer.removeChild(this._rowElements.pop());
    this._rowElements[this._rowElements.length - 1].addEventListener("focus", this._bottomBoundaryFocusListener), this._refreshRowsDimensions();
  }
  _createAccessibilityTreeNode() {
    let e = this._coreBrowserService.mainDocument.createElement("div");
    return e.setAttribute("role", "listitem"), e.tabIndex = -1, this._refreshRowDimensions(e), e;
  }
  _refreshRowsDimensions() {
    if (this._renderService.dimensions.css.cell.height) {
      Object.assign(this._accessibilityContainer.style, { width: `${this._renderService.dimensions.css.canvas.width}px`, fontSize: `${this._terminal.options.fontSize}px` }), this._rowElements.length !== this._terminal.rows && this._handleResize(this._terminal.rows);
      for (let e = 0; e < this._terminal.rows; e++) this._refreshRowDimensions(this._rowElements[e]), this._alignRowWidth(this._rowElements[e]);
    }
  }
  _refreshRowDimensions(e) {
    e.style.height = `${this._renderService.dimensions.css.cell.height}px`;
  }
  _alignRowWidth(e) {
    var _a2, _b2;
    e.style.transform = "";
    let i8 = e.getBoundingClientRect().width, r8 = (_b2 = (_a2 = this._rowColumns.get(e)) == null ? void 0 : _a2.slice(-1)) == null ? void 0 : _b2[0];
    if (!r8) return;
    let n = r8 * this._renderService.dimensions.css.cell.width;
    e.style.transform = `scaleX(${n / i8})`;
  }
};
Tt = M2([S(1, xt2), S(2, ae), S(3, ce)], Tt);
var hi = class extends D2 {
  constructor(e, i8, r8, n, o2) {
    super();
    this._element = e;
    this._mouseService = i8;
    this._renderService = r8;
    this._bufferService = n;
    this._linkProviderService = o2;
    this._linkCacheDisposables = [];
    this._isMouseOut = true;
    this._wasResized = false;
    this._activeLine = -1;
    this._onShowLinkUnderline = this._register(new v2());
    this.onShowLinkUnderline = this._onShowLinkUnderline.event;
    this._onHideLinkUnderline = this._register(new v2());
    this.onHideLinkUnderline = this._onHideLinkUnderline.event;
    this._register(C3(() => {
      var _a2;
      Ne2(this._linkCacheDisposables), this._linkCacheDisposables.length = 0, this._lastMouseEvent = void 0, (_a2 = this._activeProviderReplies) == null ? void 0 : _a2.clear();
    })), this._register(this._bufferService.onResize(() => {
      this._clearCurrentLink(), this._wasResized = true;
    })), this._register(L2(this._element, "mouseleave", () => {
      this._isMouseOut = true, this._clearCurrentLink();
    })), this._register(L2(this._element, "mousemove", this._handleMouseMove.bind(this))), this._register(L2(this._element, "mousedown", this._handleMouseDown.bind(this))), this._register(L2(this._element, "mouseup", this._handleMouseUp.bind(this)));
  }
  get currentLink() {
    return this._currentLink;
  }
  _handleMouseMove(e) {
    this._lastMouseEvent = e;
    let i8 = this._positionFromMouseEvent(e, this._element, this._mouseService);
    if (!i8) return;
    this._isMouseOut = false;
    let r8 = e.composedPath();
    for (let n = 0; n < r8.length; n++) {
      let o2 = r8[n];
      if (o2.classList.contains("xterm")) break;
      if (o2.classList.contains("xterm-hover")) return;
    }
    (!this._lastBufferCell || i8.x !== this._lastBufferCell.x || i8.y !== this._lastBufferCell.y) && (this._handleHover(i8), this._lastBufferCell = i8);
  }
  _handleHover(e) {
    if (this._activeLine !== e.y || this._wasResized) {
      this._clearCurrentLink(), this._askForLink(e, false), this._wasResized = false;
      return;
    }
    this._currentLink && this._linkAtPosition(this._currentLink.link, e) || (this._clearCurrentLink(), this._askForLink(e, true));
  }
  _askForLink(e, i8) {
    var _a2, _b2;
    (!this._activeProviderReplies || !i8) && ((_a2 = this._activeProviderReplies) == null ? void 0 : _a2.forEach((n) => {
      n == null ? void 0 : n.forEach((o2) => {
        o2.link.dispose && o2.link.dispose();
      });
    }), this._activeProviderReplies = /* @__PURE__ */ new Map(), this._activeLine = e.y);
    let r8 = false;
    for (let [n, o2] of this._linkProviderService.linkProviders.entries()) i8 ? ((_b2 = this._activeProviderReplies) == null ? void 0 : _b2.get(n)) && (r8 = this._checkLinkProviderResult(n, e, r8)) : o2.provideLinks(e.y, (l2) => {
      var _a3, _b3;
      if (this._isMouseOut) return;
      let a = l2 == null ? void 0 : l2.map((u) => ({ link: u }));
      (_a3 = this._activeProviderReplies) == null ? void 0 : _a3.set(n, a), r8 = this._checkLinkProviderResult(n, e, r8), ((_b3 = this._activeProviderReplies) == null ? void 0 : _b3.size) === this._linkProviderService.linkProviders.length && this._removeIntersectingLinks(e.y, this._activeProviderReplies);
    });
  }
  _removeIntersectingLinks(e, i8) {
    let r8 = /* @__PURE__ */ new Set();
    for (let n = 0; n < i8.size; n++) {
      let o2 = i8.get(n);
      if (o2) for (let l2 = 0; l2 < o2.length; l2++) {
        let a = o2[l2], u = a.link.range.start.y < e ? 0 : a.link.range.start.x, h2 = a.link.range.end.y > e ? this._bufferService.cols : a.link.range.end.x;
        for (let c = u; c <= h2; c++) {
          if (r8.has(c)) {
            o2.splice(l2--, 1);
            break;
          }
          r8.add(c);
        }
      }
    }
  }
  _checkLinkProviderResult(e, i8, r8) {
    var _a2;
    if (!this._activeProviderReplies) return r8;
    let n = this._activeProviderReplies.get(e), o2 = false;
    for (let l2 = 0; l2 < e; l2++) (!this._activeProviderReplies.has(l2) || this._activeProviderReplies.get(l2)) && (o2 = true);
    if (!o2 && n) {
      let l2 = n.find((a) => this._linkAtPosition(a.link, i8));
      l2 && (r8 = true, this._handleNewLink(l2));
    }
    if (this._activeProviderReplies.size === this._linkProviderService.linkProviders.length && !r8) for (let l2 = 0; l2 < this._activeProviderReplies.size; l2++) {
      let a = (_a2 = this._activeProviderReplies.get(l2)) == null ? void 0 : _a2.find((u) => this._linkAtPosition(u.link, i8));
      if (a) {
        r8 = true, this._handleNewLink(a);
        break;
      }
    }
    return r8;
  }
  _handleMouseDown() {
    this._mouseDownLink = this._currentLink;
  }
  _handleMouseUp(e) {
    if (!this._currentLink) return;
    let i8 = this._positionFromMouseEvent(e, this._element, this._mouseService);
    i8 && this._mouseDownLink && Ec(this._mouseDownLink.link, this._currentLink.link) && this._linkAtPosition(this._currentLink.link, i8) && this._currentLink.link.activate(e, this._currentLink.link.text);
  }
  _clearCurrentLink(e, i8) {
    !this._currentLink || !this._lastMouseEvent || (!e || !i8 || this._currentLink.link.range.start.y >= e && this._currentLink.link.range.end.y <= i8) && (this._linkLeave(this._element, this._currentLink.link, this._lastMouseEvent), this._currentLink = void 0, Ne2(this._linkCacheDisposables), this._linkCacheDisposables.length = 0);
  }
  _handleNewLink(e) {
    if (!this._lastMouseEvent) return;
    let i8 = this._positionFromMouseEvent(this._lastMouseEvent, this._element, this._mouseService);
    i8 && this._linkAtPosition(e.link, i8) && (this._currentLink = e, this._currentLink.state = { decorations: { underline: e.link.decorations === void 0 ? true : e.link.decorations.underline, pointerCursor: e.link.decorations === void 0 ? true : e.link.decorations.pointerCursor }, isHovered: true }, this._linkHover(this._element, e.link, this._lastMouseEvent), e.link.decorations = {}, Object.defineProperties(e.link.decorations, { pointerCursor: { get: () => {
      var _a2, _b2;
      return (_b2 = (_a2 = this._currentLink) == null ? void 0 : _a2.state) == null ? void 0 : _b2.decorations.pointerCursor;
    }, set: (r8) => {
      var _a2;
      ((_a2 = this._currentLink) == null ? void 0 : _a2.state) && this._currentLink.state.decorations.pointerCursor !== r8 && (this._currentLink.state.decorations.pointerCursor = r8, this._currentLink.state.isHovered && this._element.classList.toggle("xterm-cursor-pointer", r8));
    } }, underline: { get: () => {
      var _a2, _b2;
      return (_b2 = (_a2 = this._currentLink) == null ? void 0 : _a2.state) == null ? void 0 : _b2.decorations.underline;
    }, set: (r8) => {
      var _a2, _b2, _c3;
      ((_a2 = this._currentLink) == null ? void 0 : _a2.state) && ((_c3 = (_b2 = this._currentLink) == null ? void 0 : _b2.state) == null ? void 0 : _c3.decorations.underline) !== r8 && (this._currentLink.state.decorations.underline = r8, this._currentLink.state.isHovered && this._fireUnderlineEvent(e.link, r8));
    } } }), this._linkCacheDisposables.push(this._renderService.onRenderedViewportChange((r8) => {
      if (!this._currentLink) return;
      let n = r8.start === 0 ? 0 : r8.start + 1 + this._bufferService.buffer.ydisp, o2 = this._bufferService.buffer.ydisp + 1 + r8.end;
      if (this._currentLink.link.range.start.y >= n && this._currentLink.link.range.end.y <= o2 && (this._clearCurrentLink(n, o2), this._lastMouseEvent)) {
        let l2 = this._positionFromMouseEvent(this._lastMouseEvent, this._element, this._mouseService);
        l2 && this._askForLink(l2, false);
      }
    })));
  }
  _linkHover(e, i8, r8) {
    var _a2;
    ((_a2 = this._currentLink) == null ? void 0 : _a2.state) && (this._currentLink.state.isHovered = true, this._currentLink.state.decorations.underline && this._fireUnderlineEvent(i8, true), this._currentLink.state.decorations.pointerCursor && e.classList.add("xterm-cursor-pointer")), i8.hover && i8.hover(r8, i8.text);
  }
  _fireUnderlineEvent(e, i8) {
    let r8 = e.range, n = this._bufferService.buffer.ydisp, o2 = this._createLinkUnderlineEvent(r8.start.x - 1, r8.start.y - n - 1, r8.end.x, r8.end.y - n - 1, void 0);
    (i8 ? this._onShowLinkUnderline : this._onHideLinkUnderline).fire(o2);
  }
  _linkLeave(e, i8, r8) {
    var _a2;
    ((_a2 = this._currentLink) == null ? void 0 : _a2.state) && (this._currentLink.state.isHovered = false, this._currentLink.state.decorations.underline && this._fireUnderlineEvent(i8, false), this._currentLink.state.decorations.pointerCursor && e.classList.remove("xterm-cursor-pointer")), i8.leave && i8.leave(r8, i8.text);
  }
  _linkAtPosition(e, i8) {
    let r8 = e.range.start.y * this._bufferService.cols + e.range.start.x, n = e.range.end.y * this._bufferService.cols + e.range.end.x, o2 = i8.y * this._bufferService.cols + i8.x;
    return r8 <= o2 && o2 <= n;
  }
  _positionFromMouseEvent(e, i8, r8) {
    let n = r8.getCoords(e, i8, this._bufferService.cols, this._bufferService.rows);
    if (n) return { x: n[0], y: n[1] + this._bufferService.buffer.ydisp };
  }
  _createLinkUnderlineEvent(e, i8, r8, n, o2) {
    return { x1: e, y1: i8, x2: r8, y2: n, cols: this._bufferService.cols, fg: o2 };
  }
};
hi = M2([S(1, Dt), S(2, ce), S(3, F2), S(4, lr)], hi);
function Ec(s15, t) {
  return s15.text === t.text && s15.range.start.x === t.range.start.x && s15.range.start.y === t.range.start.y && s15.range.end.x === t.range.end.x && s15.range.end.y === t.range.end.y;
}
var yn = class extends Sn {
  constructor(e = {}) {
    super(e);
    this._linkifier = this._register(new ye());
    this.browser = tn;
    this._keyDownHandled = false;
    this._keyDownSeen = false;
    this._keyPressHandled = false;
    this._unprocessedDeadKey = false;
    this._accessibilityManager = this._register(new ye());
    this._onCursorMove = this._register(new v2());
    this.onCursorMove = this._onCursorMove.event;
    this._onKey = this._register(new v2());
    this.onKey = this._onKey.event;
    this._onRender = this._register(new v2());
    this.onRender = this._onRender.event;
    this._onSelectionChange = this._register(new v2());
    this.onSelectionChange = this._onSelectionChange.event;
    this._onTitleChange = this._register(new v2());
    this.onTitleChange = this._onTitleChange.event;
    this._onBell = this._register(new v2());
    this.onBell = this._onBell.event;
    this._onFocus = this._register(new v2());
    this._onBlur = this._register(new v2());
    this._onA11yCharEmitter = this._register(new v2());
    this._onA11yTabEmitter = this._register(new v2());
    this._onWillOpen = this._register(new v2());
    this._setup(), this._decorationService = this._instantiationService.createInstance(Tn), this._instantiationService.setService(Be, this._decorationService), this._linkProviderService = this._instantiationService.createInstance(Qr), this._instantiationService.setService(lr, this._linkProviderService), this._linkProviderService.registerLinkProvider(this._instantiationService.createInstance(wt)), this._register(this._inputHandler.onRequestBell(() => this._onBell.fire())), this._register(this._inputHandler.onRequestRefreshRows((i8) => this.refresh((i8 == null ? void 0 : i8.start) ?? 0, (i8 == null ? void 0 : i8.end) ?? this.rows - 1))), this._register(this._inputHandler.onRequestSendFocus(() => this._reportFocus())), this._register(this._inputHandler.onRequestReset(() => this.reset())), this._register(this._inputHandler.onRequestWindowsOptionsReport((i8) => this._reportWindowsOptions(i8))), this._register(this._inputHandler.onColor((i8) => this._handleColorEvent(i8))), this._register($.forward(this._inputHandler.onCursorMove, this._onCursorMove)), this._register($.forward(this._inputHandler.onTitleChange, this._onTitleChange)), this._register($.forward(this._inputHandler.onA11yChar, this._onA11yCharEmitter)), this._register($.forward(this._inputHandler.onA11yTab, this._onA11yTabEmitter)), this._register(this._bufferService.onResize((i8) => this._afterResize(i8.cols, i8.rows))), this._register(C3(() => {
      var _a2, _b2;
      this._customKeyEventHandler = void 0, (_b2 = (_a2 = this.element) == null ? void 0 : _a2.parentNode) == null ? void 0 : _b2.removeChild(this.element);
    }));
  }
  get linkifier() {
    return this._linkifier.value;
  }
  get onFocus() {
    return this._onFocus.event;
  }
  get onBlur() {
    return this._onBlur.event;
  }
  get onA11yChar() {
    return this._onA11yCharEmitter.event;
  }
  get onA11yTab() {
    return this._onA11yTabEmitter.event;
  }
  get onWillOpen() {
    return this._onWillOpen.event;
  }
  _handleColorEvent(e) {
    if (this._themeService) for (let i8 of e) {
      let r8, n = "";
      switch (i8.index) {
        case 256:
          r8 = "foreground", n = "10";
          break;
        case 257:
          r8 = "background", n = "11";
          break;
        case 258:
          r8 = "cursor", n = "12";
          break;
        default:
          r8 = "ansi", n = "4;" + i8.index;
      }
      switch (i8.type) {
        case 0:
          let o2 = U.toColorRGB(r8 === "ansi" ? this._themeService.colors.ansi[i8.index] : this._themeService.colors[r8]);
          this.coreService.triggerDataEvent(`${b.ESC}]${n};${ml(o2)}${fs.ST}`);
          break;
        case 1:
          if (r8 === "ansi") this._themeService.modifyColors((l2) => l2.ansi[i8.index] = j.toColor(...i8.color));
          else {
            let l2 = r8;
            this._themeService.modifyColors((a) => a[l2] = j.toColor(...i8.color));
          }
          break;
        case 2:
          this._themeService.restoreColor(i8.index);
          break;
      }
    }
  }
  _setup() {
    super._setup(), this._customKeyEventHandler = void 0;
  }
  get buffer() {
    return this.buffers.active;
  }
  focus() {
    this.textarea && this.textarea.focus({ preventScroll: true });
  }
  _handleScreenReaderModeOptionChange(e) {
    e ? !this._accessibilityManager.value && this._renderService && (this._accessibilityManager.value = this._instantiationService.createInstance(Tt, this)) : this._accessibilityManager.clear();
  }
  _handleTextAreaFocus(e) {
    this.coreService.decPrivateModes.sendFocus && this.coreService.triggerDataEvent(b.ESC + "[I"), this.element.classList.add("focus"), this._showCursor(), this._onFocus.fire();
  }
  blur() {
    var _a2;
    return (_a2 = this.textarea) == null ? void 0 : _a2.blur();
  }
  _handleTextAreaBlur() {
    this.textarea.value = "", this.refresh(this.buffer.y, this.buffer.y), this.coreService.decPrivateModes.sendFocus && this.coreService.triggerDataEvent(b.ESC + "[O"), this.element.classList.remove("focus"), this._onBlur.fire();
  }
  _syncTextArea() {
    if (!this.textarea || !this.buffer.isCursorInViewport || this._compositionHelper.isComposing || !this._renderService) return;
    let e = this.buffer.ybase + this.buffer.y, i8 = this.buffer.lines.get(e);
    if (!i8) return;
    let r8 = Math.min(this.buffer.x, this.cols - 1), n = this._renderService.dimensions.css.cell.height, o2 = i8.getWidth(r8), l2 = this._renderService.dimensions.css.cell.width * o2, a = this.buffer.y * this._renderService.dimensions.css.cell.height, u = r8 * this._renderService.dimensions.css.cell.width;
    this.textarea.style.left = u + "px", this.textarea.style.top = a + "px", this.textarea.style.width = l2 + "px", this.textarea.style.height = n + "px", this.textarea.style.lineHeight = n + "px", this.textarea.style.zIndex = "-5";
  }
  _initGlobal() {
    this._bindKeys(), this._register(L2(this.element, "copy", (i8) => {
      this.hasSelection() && Vs(i8, this._selectionService);
    }));
    let e = (i8) => qs(i8, this.textarea, this.coreService, this.optionsService);
    this._register(L2(this.textarea, "paste", e)), this._register(L2(this.element, "paste", e)), Ss ? this._register(L2(this.element, "mousedown", (i8) => {
      i8.button === 2 && Pn(i8, this.textarea, this.screenElement, this._selectionService, this.options.rightClickSelectsWord);
    })) : this._register(L2(this.element, "contextmenu", (i8) => {
      Pn(i8, this.textarea, this.screenElement, this._selectionService, this.options.rightClickSelectsWord);
    })), Bi && this._register(L2(this.element, "auxclick", (i8) => {
      i8.button === 1 && Mn(i8, this.textarea, this.screenElement);
    }));
  }
  _bindKeys() {
    this._register(L2(this.textarea, "keyup", (e) => this._keyUp(e), true)), this._register(L2(this.textarea, "keydown", (e) => this._keyDown(e), true)), this._register(L2(this.textarea, "keypress", (e) => this._keyPress(e), true)), this._register(L2(this.textarea, "compositionstart", () => this._compositionHelper.compositionstart())), this._register(L2(this.textarea, "compositionupdate", (e) => this._compositionHelper.compositionupdate(e))), this._register(L2(this.textarea, "compositionend", () => this._compositionHelper.compositionend())), this._register(L2(this.textarea, "input", (e) => this._inputEvent(e), true)), this._register(this.onRender(() => this._compositionHelper.updateCompositionElements()));
  }
  open(e) {
    var _a2;
    if (!e) throw new Error("Terminal requires a parent element.");
    if (e.isConnected || this._logService.debug("Terminal.open was called on an element that was not attached to the DOM"), ((_a2 = this.element) == null ? void 0 : _a2.ownerDocument.defaultView) && this._coreBrowserService) {
      this.element.ownerDocument.defaultView !== this._coreBrowserService.window && (this._coreBrowserService.window = this.element.ownerDocument.defaultView);
      return;
    }
    this._document = e.ownerDocument, this.options.documentOverride && this.options.documentOverride instanceof Document && (this._document = this.optionsService.rawOptions.documentOverride), this.element = this._document.createElement("div"), this.element.dir = "ltr", this.element.classList.add("terminal"), this.element.classList.add("xterm"), e.appendChild(this.element);
    let i8 = this._document.createDocumentFragment();
    this._viewportElement = this._document.createElement("div"), this._viewportElement.classList.add("xterm-viewport"), i8.appendChild(this._viewportElement), this.screenElement = this._document.createElement("div"), this.screenElement.classList.add("xterm-screen"), this._register(L2(this.screenElement, "mousemove", (o2) => this.updateCursorStyle(o2))), this._helperContainer = this._document.createElement("div"), this._helperContainer.classList.add("xterm-helpers"), this.screenElement.appendChild(this._helperContainer), i8.appendChild(this.screenElement);
    let r8 = this.textarea = this._document.createElement("textarea");
    this.textarea.classList.add("xterm-helper-textarea"), this.textarea.setAttribute("aria-label", mi.get()), Ts || this.textarea.setAttribute("aria-multiline", "false"), this.textarea.setAttribute("autocorrect", "off"), this.textarea.setAttribute("autocapitalize", "off"), this.textarea.setAttribute("spellcheck", "false"), this.textarea.tabIndex = 0, this._register(this.optionsService.onSpecificOptionChange("disableStdin", () => r8.readOnly = this.optionsService.rawOptions.disableStdin)), this.textarea.readOnly = this.optionsService.rawOptions.disableStdin, this._coreBrowserService = this._register(this._instantiationService.createInstance(Jr, this.textarea, e.ownerDocument.defaultView ?? window, this._document ?? typeof window < "u" ? window.document : null)), this._instantiationService.setService(ae, this._coreBrowserService), this._register(L2(this.textarea, "focus", (o2) => this._handleTextAreaFocus(o2))), this._register(L2(this.textarea, "blur", () => this._handleTextAreaBlur())), this._helperContainer.appendChild(this.textarea), this._charSizeService = this._instantiationService.createInstance(jt2, this._document, this._helperContainer), this._instantiationService.setService(nt, this._charSizeService), this._themeService = this._instantiationService.createInstance(ti), this._instantiationService.setService(Re2, this._themeService), this._characterJoinerService = this._instantiationService.createInstance(ct), this._instantiationService.setService(or, this._characterJoinerService), this._renderService = this._register(this._instantiationService.createInstance(Qt, this.rows, this.screenElement)), this._instantiationService.setService(ce, this._renderService), this._register(this._renderService.onRenderedViewportChange((o2) => this._onRender.fire(o2))), this.onResize((o2) => this._renderService.resize(o2.cols, o2.rows)), this._compositionView = this._document.createElement("div"), this._compositionView.classList.add("composition-view"), this._compositionHelper = this._instantiationService.createInstance($t, this.textarea, this._compositionView), this._helperContainer.appendChild(this._compositionView), this._mouseService = this._instantiationService.createInstance(Xt2), this._instantiationService.setService(Dt, this._mouseService);
    let n = this._linkifier.value = this._register(this._instantiationService.createInstance(hi, this.screenElement));
    this.element.appendChild(i8);
    try {
      this._onWillOpen.fire(this.element);
    } catch {
    }
    this._renderService.hasRenderer() || this._renderService.setRenderer(this._createRenderer()), this._register(this.onCursorMove(() => {
      this._renderService.handleCursorMove(), this._syncTextArea();
    })), this._register(this.onResize(() => this._renderService.handleResize(this.cols, this.rows))), this._register(this.onBlur(() => this._renderService.handleBlur())), this._register(this.onFocus(() => this._renderService.handleFocus())), this._viewport = this._register(this._instantiationService.createInstance(zt2, this.element, this.screenElement)), this._register(this._viewport.onRequestScrollLines((o2) => {
      super.scrollLines(o2, false), this.refresh(0, this.rows - 1);
    })), this._selectionService = this._register(this._instantiationService.createInstance(ei, this.element, this.screenElement, n)), this._instantiationService.setService(Qs, this._selectionService), this._register(this._selectionService.onRequestScrollLines((o2) => this.scrollLines(o2.amount, o2.suppressScrollEvent))), this._register(this._selectionService.onSelectionChange(() => this._onSelectionChange.fire())), this._register(this._selectionService.onRequestRedraw((o2) => this._renderService.handleSelectionChanged(o2.start, o2.end, o2.columnSelectMode))), this._register(this._selectionService.onLinuxMouseSelection((o2) => {
      this.textarea.value = o2, this.textarea.focus(), this.textarea.select();
    })), this._register($.any(this._onScroll.event, this._inputHandler.onScroll)(() => {
      var _a3;
      this._selectionService.refresh(), (_a3 = this._viewport) == null ? void 0 : _a3.queueSync();
    })), this._register(this._instantiationService.createInstance(Gt, this.screenElement)), this._register(L2(this.element, "mousedown", (o2) => this._selectionService.handleMouseDown(o2))), this.coreMouseService.areMouseEventsActive ? (this._selectionService.disable(), this.element.classList.add("enable-mouse-events")) : this._selectionService.enable(), this.options.screenReaderMode && (this._accessibilityManager.value = this._instantiationService.createInstance(Tt, this)), this._register(this.optionsService.onSpecificOptionChange("screenReaderMode", (o2) => this._handleScreenReaderModeOptionChange(o2))), this.options.overviewRuler.width && (this._overviewRulerRenderer = this._register(this._instantiationService.createInstance(bt, this._viewportElement, this.screenElement))), this.optionsService.onSpecificOptionChange("overviewRuler", (o2) => {
      !this._overviewRulerRenderer && o2 && this._viewportElement && this.screenElement && (this._overviewRulerRenderer = this._register(this._instantiationService.createInstance(bt, this._viewportElement, this.screenElement)));
    }), this._charSizeService.measure(), this.refresh(0, this.rows - 1), this._initGlobal(), this.bindMouse();
  }
  _createRenderer() {
    return this._instantiationService.createInstance(Yt, this, this._document, this.element, this.screenElement, this._viewportElement, this._helperContainer, this.linkifier);
  }
  bindMouse() {
    let e = this, i8 = this.element;
    function r8(l2) {
      var _a2, _b2, _c3, _d2, _e4;
      let a = e._mouseService.getMouseReportCoords(l2, e.screenElement);
      if (!a) return false;
      let u, h2;
      switch (l2.overrideType || l2.type) {
        case "mousemove":
          h2 = 32, l2.buttons === void 0 ? (u = 3, l2.button !== void 0 && (u = l2.button < 3 ? l2.button : 3)) : u = l2.buttons & 1 ? 0 : l2.buttons & 4 ? 1 : l2.buttons & 2 ? 2 : 3;
          break;
        case "mouseup":
          h2 = 0, u = l2.button < 3 ? l2.button : 3;
          break;
        case "mousedown":
          h2 = 1, u = l2.button < 3 ? l2.button : 3;
          break;
        case "wheel":
          if (e._customWheelEventHandler && e._customWheelEventHandler(l2) === false) return false;
          let c = l2.deltaY;
          if (c === 0 || e.coreMouseService.consumeWheelEvent(l2, (_d2 = (_c3 = (_b2 = (_a2 = e._renderService) == null ? void 0 : _a2.dimensions) == null ? void 0 : _b2.device) == null ? void 0 : _c3.cell) == null ? void 0 : _d2.height, (_e4 = e._coreBrowserService) == null ? void 0 : _e4.dpr) === 0) return false;
          h2 = c < 0 ? 0 : 1, u = 4;
          break;
        default:
          return false;
      }
      return h2 === void 0 || u === void 0 || u > 4 ? false : e.coreMouseService.triggerMouseEvent({ col: a.col, row: a.row, x: a.x, y: a.y, button: u, action: h2, ctrl: l2.ctrlKey, alt: l2.altKey, shift: l2.shiftKey });
    }
    let n = { mouseup: null, wheel: null, mousedrag: null, mousemove: null }, o2 = { mouseup: (l2) => (r8(l2), l2.buttons || (this._document.removeEventListener("mouseup", n.mouseup), n.mousedrag && this._document.removeEventListener("mousemove", n.mousedrag)), this.cancel(l2)), wheel: (l2) => (r8(l2), this.cancel(l2, true)), mousedrag: (l2) => {
      l2.buttons && r8(l2);
    }, mousemove: (l2) => {
      l2.buttons || r8(l2);
    } };
    this._register(this.coreMouseService.onProtocolChange((l2) => {
      l2 ? (this.optionsService.rawOptions.logLevel === "debug" && this._logService.debug("Binding to mouse events:", this.coreMouseService.explainEvents(l2)), this.element.classList.add("enable-mouse-events"), this._selectionService.disable()) : (this._logService.debug("Unbinding from mouse events."), this.element.classList.remove("enable-mouse-events"), this._selectionService.enable()), l2 & 8 ? n.mousemove || (i8.addEventListener("mousemove", o2.mousemove), n.mousemove = o2.mousemove) : (i8.removeEventListener("mousemove", n.mousemove), n.mousemove = null), l2 & 16 ? n.wheel || (i8.addEventListener("wheel", o2.wheel, { passive: false }), n.wheel = o2.wheel) : (i8.removeEventListener("wheel", n.wheel), n.wheel = null), l2 & 2 ? n.mouseup || (n.mouseup = o2.mouseup) : (this._document.removeEventListener("mouseup", n.mouseup), n.mouseup = null), l2 & 4 ? n.mousedrag || (n.mousedrag = o2.mousedrag) : (this._document.removeEventListener("mousemove", n.mousedrag), n.mousedrag = null);
    })), this.coreMouseService.activeProtocol = this.coreMouseService.activeProtocol, this._register(L2(i8, "mousedown", (l2) => {
      if (l2.preventDefault(), this.focus(), !(!this.coreMouseService.areMouseEventsActive || this._selectionService.shouldForceSelection(l2))) return r8(l2), n.mouseup && this._document.addEventListener("mouseup", n.mouseup), n.mousedrag && this._document.addEventListener("mousemove", n.mousedrag), this.cancel(l2);
    })), this._register(L2(i8, "wheel", (l2) => {
      var _a2, _b2, _c3, _d2, _e4;
      if (!n.wheel) {
        if (this._customWheelEventHandler && this._customWheelEventHandler(l2) === false) return false;
        if (!this.buffer.hasScrollback) {
          if (l2.deltaY === 0) return false;
          if (e.coreMouseService.consumeWheelEvent(l2, (_d2 = (_c3 = (_b2 = (_a2 = e._renderService) == null ? void 0 : _a2.dimensions) == null ? void 0 : _b2.device) == null ? void 0 : _c3.cell) == null ? void 0 : _d2.height, (_e4 = e._coreBrowserService) == null ? void 0 : _e4.dpr) === 0) return this.cancel(l2, true);
          let h2 = b.ESC + (this.coreService.decPrivateModes.applicationCursorKeys ? "O" : "[") + (l2.deltaY < 0 ? "A" : "B");
          return this.coreService.triggerDataEvent(h2, true), this.cancel(l2, true);
        }
      }
    }, { passive: false }));
  }
  refresh(e, i8) {
    var _a2;
    (_a2 = this._renderService) == null ? void 0 : _a2.refreshRows(e, i8);
  }
  updateCursorStyle(e) {
    var _a2;
    ((_a2 = this._selectionService) == null ? void 0 : _a2.shouldColumnSelect(e)) ? this.element.classList.add("column-select") : this.element.classList.remove("column-select");
  }
  _showCursor() {
    this.coreService.isCursorInitialized || (this.coreService.isCursorInitialized = true, this.refresh(this.buffer.y, this.buffer.y));
  }
  scrollLines(e, i8) {
    this._viewport ? this._viewport.scrollLines(e) : super.scrollLines(e, i8), this.refresh(0, this.rows - 1);
  }
  scrollPages(e) {
    this.scrollLines(e * (this.rows - 1));
  }
  scrollToTop() {
    this.scrollLines(-this._bufferService.buffer.ydisp);
  }
  scrollToBottom(e) {
    e && this._viewport ? this._viewport.scrollToLine(this.buffer.ybase, true) : this.scrollLines(this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
  }
  scrollToLine(e) {
    let i8 = e - this._bufferService.buffer.ydisp;
    i8 !== 0 && this.scrollLines(i8);
  }
  paste(e) {
    Cn(e, this.textarea, this.coreService, this.optionsService);
  }
  attachCustomKeyEventHandler(e) {
    this._customKeyEventHandler = e;
  }
  attachCustomWheelEventHandler(e) {
    this._customWheelEventHandler = e;
  }
  registerLinkProvider(e) {
    return this._linkProviderService.registerLinkProvider(e);
  }
  registerCharacterJoiner(e) {
    if (!this._characterJoinerService) throw new Error("Terminal must be opened first");
    let i8 = this._characterJoinerService.register(e);
    return this.refresh(0, this.rows - 1), i8;
  }
  deregisterCharacterJoiner(e) {
    if (!this._characterJoinerService) throw new Error("Terminal must be opened first");
    this._characterJoinerService.deregister(e) && this.refresh(0, this.rows - 1);
  }
  get markers() {
    return this.buffer.markers;
  }
  registerMarker(e) {
    return this.buffer.addMarker(this.buffer.ybase + this.buffer.y + e);
  }
  registerDecoration(e) {
    return this._decorationService.registerDecoration(e);
  }
  hasSelection() {
    return this._selectionService ? this._selectionService.hasSelection : false;
  }
  select(e, i8, r8) {
    this._selectionService.setSelection(e, i8, r8);
  }
  getSelection() {
    return this._selectionService ? this._selectionService.selectionText : "";
  }
  getSelectionPosition() {
    if (!(!this._selectionService || !this._selectionService.hasSelection)) return { start: { x: this._selectionService.selectionStart[0], y: this._selectionService.selectionStart[1] }, end: { x: this._selectionService.selectionEnd[0], y: this._selectionService.selectionEnd[1] } };
  }
  clearSelection() {
    var _a2;
    (_a2 = this._selectionService) == null ? void 0 : _a2.clearSelection();
  }
  selectAll() {
    var _a2;
    (_a2 = this._selectionService) == null ? void 0 : _a2.selectAll();
  }
  selectLines(e, i8) {
    var _a2;
    (_a2 = this._selectionService) == null ? void 0 : _a2.selectLines(e, i8);
  }
  _keyDown(e) {
    if (this._keyDownHandled = false, this._keyDownSeen = true, this._customKeyEventHandler && this._customKeyEventHandler(e) === false) return false;
    let i8 = this.browser.isMac && this.options.macOptionIsMeta && e.altKey;
    if (!i8 && !this._compositionHelper.keydown(e)) return this.options.scrollOnUserInput && this.buffer.ybase !== this.buffer.ydisp && this.scrollToBottom(true), false;
    !i8 && (e.key === "Dead" || e.key === "AltGraph") && (this._unprocessedDeadKey = true);
    let r8 = Il(e, this.coreService.decPrivateModes.applicationCursorKeys, this.browser.isMac, this.options.macOptionIsMeta);
    if (this.updateCursorStyle(e), r8.type === 3 || r8.type === 2) {
      let n = this.rows - 1;
      return this.scrollLines(r8.type === 2 ? -n : n), this.cancel(e, true);
    }
    if (r8.type === 1 && this.selectAll(), this._isThirdLevelShift(this.browser, e) || (r8.cancel && this.cancel(e, true), !r8.key) || e.key && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1 && e.key.charCodeAt(0) >= 65 && e.key.charCodeAt(0) <= 90) return true;
    if (this._unprocessedDeadKey) return this._unprocessedDeadKey = false, true;
    if ((r8.key === b.ETX || r8.key === b.CR) && (this.textarea.value = ""), this._onKey.fire({ key: r8.key, domEvent: e }), this._showCursor(), this.coreService.triggerDataEvent(r8.key, true), !this.optionsService.rawOptions.screenReaderMode || e.altKey || e.ctrlKey) return this.cancel(e, true);
    this._keyDownHandled = true;
  }
  _isThirdLevelShift(e, i8) {
    let r8 = e.isMac && !this.options.macOptionIsMeta && i8.altKey && !i8.ctrlKey && !i8.metaKey || e.isWindows && i8.altKey && i8.ctrlKey && !i8.metaKey || e.isWindows && i8.getModifierState("AltGraph");
    return i8.type === "keypress" ? r8 : r8 && (!i8.keyCode || i8.keyCode > 47);
  }
  _keyUp(e) {
    this._keyDownSeen = false, !(this._customKeyEventHandler && this._customKeyEventHandler(e) === false) && (Tc(e) || this.focus(), this.updateCursorStyle(e), this._keyPressHandled = false);
  }
  _keyPress(e) {
    let i8;
    if (this._keyPressHandled = false, this._keyDownHandled || this._customKeyEventHandler && this._customKeyEventHandler(e) === false) return false;
    if (this.cancel(e), e.charCode) i8 = e.charCode;
    else if (e.which === null || e.which === void 0) i8 = e.keyCode;
    else if (e.which !== 0 && e.charCode !== 0) i8 = e.which;
    else return false;
    return !i8 || (e.altKey || e.ctrlKey || e.metaKey) && !this._isThirdLevelShift(this.browser, e) ? false : (i8 = String.fromCharCode(i8), this._onKey.fire({ key: i8, domEvent: e }), this._showCursor(), this.coreService.triggerDataEvent(i8, true), this._keyPressHandled = true, this._unprocessedDeadKey = false, true);
  }
  _inputEvent(e) {
    if (e.data && e.inputType === "insertText" && (!e.composed || !this._keyDownSeen) && !this.optionsService.rawOptions.screenReaderMode) {
      if (this._keyPressHandled) return false;
      this._unprocessedDeadKey = false;
      let i8 = e.data;
      return this.coreService.triggerDataEvent(i8, true), this.cancel(e), true;
    }
    return false;
  }
  resize(e, i8) {
    if (e === this.cols && i8 === this.rows) {
      this._charSizeService && !this._charSizeService.hasValidSize && this._charSizeService.measure();
      return;
    }
    super.resize(e, i8);
  }
  _afterResize(e, i8) {
    var _a2;
    (_a2 = this._charSizeService) == null ? void 0 : _a2.measure();
  }
  clear() {
    if (!(this.buffer.ybase === 0 && this.buffer.y === 0)) {
      this.buffer.clearAllMarkers(), this.buffer.lines.set(0, this.buffer.lines.get(this.buffer.ybase + this.buffer.y)), this.buffer.lines.length = 1, this.buffer.ydisp = 0, this.buffer.ybase = 0, this.buffer.y = 0;
      for (let e = 1; e < this.rows; e++) this.buffer.lines.push(this.buffer.getBlankLine(X));
      this._onScroll.fire({ position: this.buffer.ydisp }), this.refresh(0, this.rows - 1);
    }
  }
  reset() {
    var _a2;
    this.options.rows = this.rows, this.options.cols = this.cols;
    let e = this._customKeyEventHandler;
    this._setup(), super.reset(), (_a2 = this._selectionService) == null ? void 0 : _a2.reset(), this._decorationService.reset(), this._customKeyEventHandler = e, this.refresh(0, this.rows - 1);
  }
  clearTextureAtlas() {
    var _a2;
    (_a2 = this._renderService) == null ? void 0 : _a2.clearTextureAtlas();
  }
  _reportFocus() {
    var _a2;
    ((_a2 = this.element) == null ? void 0 : _a2.classList.contains("focus")) ? this.coreService.triggerDataEvent(b.ESC + "[I") : this.coreService.triggerDataEvent(b.ESC + "[O");
  }
  _reportWindowsOptions(e) {
    if (this._renderService) switch (e) {
      case 0:
        let i8 = this._renderService.dimensions.css.canvas.width.toFixed(0), r8 = this._renderService.dimensions.css.canvas.height.toFixed(0);
        this.coreService.triggerDataEvent(`${b.ESC}[4;${r8};${i8}t`);
        break;
      case 1:
        let n = this._renderService.dimensions.css.cell.width.toFixed(0), o2 = this._renderService.dimensions.css.cell.height.toFixed(0);
        this.coreService.triggerDataEvent(`${b.ESC}[6;${o2};${n}t`);
        break;
    }
  }
  cancel(e, i8) {
    if (!(!this.options.cancelEvents && !i8)) return e.preventDefault(), e.stopPropagation(), false;
  }
};
function Tc(s15) {
  return s15.keyCode === 16 || s15.keyCode === 17 || s15.keyCode === 18;
}
var xn = class {
  constructor() {
    this._addons = [];
  }
  dispose() {
    for (let t = this._addons.length - 1; t >= 0; t--) this._addons[t].instance.dispose();
  }
  loadAddon(t, e) {
    let i8 = { instance: e, dispose: e.dispose, isDisposed: false };
    this._addons.push(i8), e.dispose = () => this._wrappedAddonDispose(i8), e.activate(t);
  }
  _wrappedAddonDispose(t) {
    if (t.isDisposed) return;
    let e = -1;
    for (let i8 = 0; i8 < this._addons.length; i8++) if (this._addons[i8] === t) {
      e = i8;
      break;
    }
    if (e === -1) throw new Error("Could not dispose an addon that has not been loaded");
    t.isDisposed = true, t.dispose.apply(t.instance), this._addons.splice(e, 1);
  }
};
var wn = class {
  constructor(t) {
    this._line = t;
  }
  get isWrapped() {
    return this._line.isWrapped;
  }
  get length() {
    return this._line.length;
  }
  getCell(t, e) {
    if (!(t < 0 || t >= this._line.length)) return e ? (this._line.loadCell(t, e), e) : this._line.loadCell(t, new q());
  }
  translateToString(t, e, i8) {
    return this._line.translateToString(t, e, i8);
  }
};
var Ji = class {
  constructor(t, e) {
    this._buffer = t;
    this.type = e;
  }
  init(t) {
    return this._buffer = t, this;
  }
  get cursorY() {
    return this._buffer.y;
  }
  get cursorX() {
    return this._buffer.x;
  }
  get viewportY() {
    return this._buffer.ydisp;
  }
  get baseY() {
    return this._buffer.ybase;
  }
  get length() {
    return this._buffer.lines.length;
  }
  getLine(t) {
    let e = this._buffer.lines.get(t);
    if (e) return new wn(e);
  }
  getNullCell() {
    return new q();
  }
};
var Dn = class extends D2 {
  constructor(e) {
    super();
    this._core = e;
    this._onBufferChange = this._register(new v2());
    this.onBufferChange = this._onBufferChange.event;
    this._normal = new Ji(this._core.buffers.normal, "normal"), this._alternate = new Ji(this._core.buffers.alt, "alternate"), this._core.buffers.onBufferActivate(() => this._onBufferChange.fire(this.active));
  }
  get active() {
    if (this._core.buffers.active === this._core.buffers.normal) return this.normal;
    if (this._core.buffers.active === this._core.buffers.alt) return this.alternate;
    throw new Error("Active buffer is neither normal nor alternate");
  }
  get normal() {
    return this._normal.init(this._core.buffers.normal);
  }
  get alternate() {
    return this._alternate.init(this._core.buffers.alt);
  }
};
var Rn = class {
  constructor(t) {
    this._core = t;
  }
  registerCsiHandler(t, e) {
    return this._core.registerCsiHandler(t, (i8) => e(i8.toArray()));
  }
  addCsiHandler(t, e) {
    return this.registerCsiHandler(t, e);
  }
  registerDcsHandler(t, e) {
    return this._core.registerDcsHandler(t, (i8, r8) => e(i8, r8.toArray()));
  }
  addDcsHandler(t, e) {
    return this.registerDcsHandler(t, e);
  }
  registerEscHandler(t, e) {
    return this._core.registerEscHandler(t, e);
  }
  addEscHandler(t, e) {
    return this.registerEscHandler(t, e);
  }
  registerOscHandler(t, e) {
    return this._core.registerOscHandler(t, e);
  }
  addOscHandler(t, e) {
    return this.registerOscHandler(t, e);
  }
};
var Ln = class {
  constructor(t) {
    this._core = t;
  }
  register(t) {
    this._core.unicodeService.register(t);
  }
  get versions() {
    return this._core.unicodeService.versions;
  }
  get activeVersion() {
    return this._core.unicodeService.activeVersion;
  }
  set activeVersion(t) {
    this._core.unicodeService.activeVersion = t;
  }
};
var Ic = ["cols", "rows"], Ue = 0, Dl = class extends D2 {
  constructor(t) {
    super(), this._core = this._register(new yn(t)), this._addonManager = this._register(new xn()), this._publicOptions = { ...this._core.options };
    let e = (r8) => this._core.options[r8], i8 = (r8, n) => {
      this._checkReadonlyOptions(r8), this._core.options[r8] = n;
    };
    for (let r8 in this._core.options) {
      let n = { get: e.bind(this, r8), set: i8.bind(this, r8) };
      Object.defineProperty(this._publicOptions, r8, n);
    }
  }
  _checkReadonlyOptions(t) {
    if (Ic.includes(t)) throw new Error(`Option "${t}" can only be set in the constructor`);
  }
  _checkProposedApi() {
    if (!this._core.optionsService.rawOptions.allowProposedApi) throw new Error("You must set the allowProposedApi option to true to use proposed API");
  }
  get onBell() {
    return this._core.onBell;
  }
  get onBinary() {
    return this._core.onBinary;
  }
  get onCursorMove() {
    return this._core.onCursorMove;
  }
  get onData() {
    return this._core.onData;
  }
  get onKey() {
    return this._core.onKey;
  }
  get onLineFeed() {
    return this._core.onLineFeed;
  }
  get onRender() {
    return this._core.onRender;
  }
  get onResize() {
    return this._core.onResize;
  }
  get onScroll() {
    return this._core.onScroll;
  }
  get onSelectionChange() {
    return this._core.onSelectionChange;
  }
  get onTitleChange() {
    return this._core.onTitleChange;
  }
  get onWriteParsed() {
    return this._core.onWriteParsed;
  }
  get element() {
    return this._core.element;
  }
  get parser() {
    return this._parser || (this._parser = new Rn(this._core)), this._parser;
  }
  get unicode() {
    return this._checkProposedApi(), new Ln(this._core);
  }
  get textarea() {
    return this._core.textarea;
  }
  get rows() {
    return this._core.rows;
  }
  get cols() {
    return this._core.cols;
  }
  get buffer() {
    return this._buffer || (this._buffer = this._register(new Dn(this._core))), this._buffer;
  }
  get markers() {
    return this._checkProposedApi(), this._core.markers;
  }
  get modes() {
    let t = this._core.coreService.decPrivateModes, e = "none";
    switch (this._core.coreMouseService.activeProtocol) {
      case "X10":
        e = "x10";
        break;
      case "VT200":
        e = "vt200";
        break;
      case "DRAG":
        e = "drag";
        break;
      case "ANY":
        e = "any";
        break;
    }
    return { applicationCursorKeysMode: t.applicationCursorKeys, applicationKeypadMode: t.applicationKeypad, bracketedPasteMode: t.bracketedPasteMode, insertMode: this._core.coreService.modes.insertMode, mouseTrackingMode: e, originMode: t.origin, reverseWraparoundMode: t.reverseWraparound, sendFocusMode: t.sendFocus, synchronizedOutputMode: t.synchronizedOutput, wraparoundMode: t.wraparound };
  }
  get options() {
    return this._publicOptions;
  }
  set options(t) {
    for (let e in t) this._publicOptions[e] = t[e];
  }
  blur() {
    this._core.blur();
  }
  focus() {
    this._core.focus();
  }
  input(t, e = true) {
    this._core.input(t, e);
  }
  resize(t, e) {
    this._verifyIntegers(t, e), this._core.resize(t, e);
  }
  open(t) {
    this._core.open(t);
  }
  attachCustomKeyEventHandler(t) {
    this._core.attachCustomKeyEventHandler(t);
  }
  attachCustomWheelEventHandler(t) {
    this._core.attachCustomWheelEventHandler(t);
  }
  registerLinkProvider(t) {
    return this._core.registerLinkProvider(t);
  }
  registerCharacterJoiner(t) {
    return this._checkProposedApi(), this._core.registerCharacterJoiner(t);
  }
  deregisterCharacterJoiner(t) {
    this._checkProposedApi(), this._core.deregisterCharacterJoiner(t);
  }
  registerMarker(t = 0) {
    return this._verifyIntegers(t), this._core.registerMarker(t);
  }
  registerDecoration(t) {
    return this._checkProposedApi(), this._verifyPositiveIntegers(t.x ?? 0, t.width ?? 0, t.height ?? 0), this._core.registerDecoration(t);
  }
  hasSelection() {
    return this._core.hasSelection();
  }
  select(t, e, i8) {
    this._verifyIntegers(t, e, i8), this._core.select(t, e, i8);
  }
  getSelection() {
    return this._core.getSelection();
  }
  getSelectionPosition() {
    return this._core.getSelectionPosition();
  }
  clearSelection() {
    this._core.clearSelection();
  }
  selectAll() {
    this._core.selectAll();
  }
  selectLines(t, e) {
    this._verifyIntegers(t, e), this._core.selectLines(t, e);
  }
  dispose() {
    super.dispose();
  }
  scrollLines(t) {
    this._verifyIntegers(t), this._core.scrollLines(t);
  }
  scrollPages(t) {
    this._verifyIntegers(t), this._core.scrollPages(t);
  }
  scrollToTop() {
    this._core.scrollToTop();
  }
  scrollToBottom() {
    this._core.scrollToBottom();
  }
  scrollToLine(t) {
    this._verifyIntegers(t), this._core.scrollToLine(t);
  }
  clear() {
    this._core.clear();
  }
  write(t, e) {
    this._core.write(t, e);
  }
  writeln(t, e) {
    this._core.write(t), this._core.write(`\r
`, e);
  }
  paste(t) {
    this._core.paste(t);
  }
  refresh(t, e) {
    this._verifyIntegers(t, e), this._core.refresh(t, e);
  }
  reset() {
    this._core.reset();
  }
  clearTextureAtlas() {
    this._core.clearTextureAtlas();
  }
  loadAddon(t) {
    this._addonManager.loadAddon(this, t);
  }
  static get strings() {
    return { get promptLabel() {
      return mi.get();
    }, set promptLabel(t) {
      mi.set(t);
    }, get tooMuchOutput() {
      return _i.get();
    }, set tooMuchOutput(t) {
      _i.set(t);
    } };
  }
  _verifyIntegers(...t) {
    for (Ue of t) if (Ue === 1 / 0 || isNaN(Ue) || Ue % 1 !== 0) throw new Error("This API only accepts integers");
  }
  _verifyPositiveIntegers(...t) {
    for (Ue of t) if (Ue && (Ue === 1 / 0 || isNaN(Ue) || Ue % 1 !== 0 || Ue < 0)) throw new Error("This API only accepts positive integers");
  }
};
async function copyText(text) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const back = document.activeElement;
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
    }
    area.remove();
    back == null ? void 0 : back.focus({ preventScroll: true });
    return ok;
  }
}
async function readClipboard() {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return void 0;
  }
}
const safePaste = (text) => text.replaceAll("\x1B", "");
const isMac = /mac|iphone|ipad/i.test(navigator.platform);
function letterOf({ key, code }) {
  var _a2;
  if (/^[\p{ASCII}\p{Script=Latin}]$/u.test(key)) return key.toLowerCase();
  return (_a2 = /^Key([A-Z])$/.exec(code)) == null ? void 0 : _a2[1].toLowerCase();
}
function commandFor(e, mac) {
  const mod = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (mod && !e.altKey) {
    const letter = letterOf(e);
    if (letter === "f" && (mac || e.shiftKey)) return "find";
    if (mac && letter === "k" && !e.shiftKey) return "clear";
    if (e.key === "=" || e.key === "+") return "font-up";
    if (e.key === "-") return "font-down";
    if (e.key === "0") return "font-reset";
  }
  if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) return { tab: Number(digit[1]) - 1 };
    const keys = {
      KeyN: "new",
      KeyD: "split-row",
      KeyS: "split-col",
      KeyW: "close",
      KeyK: "clear",
      BracketRight: "next-tab",
      BracketLeft: "prev-tab",
      KeyO: "next-pane"
    };
    return keys[e.code];
  }
  return void 0;
}
const keyLabel = (win, mac) => isMac ? mac : win;
function resizeInTurn(term, cols, rows, done) {
  term.write("", () => {
    if (cols === term.cols && rows === term.rows) return;
    term.resize(cols, rows);
    done();
  });
}
function resetInTurn(term, cols, rows) {
  term.write("", () => {
    term.reset();
    term.resize(cols, rows);
  });
}
const BEHIND = 256 * 1024;
const FIT_MS = 60;
const FONT = '"JetBrains Mono", "Cascadia Code", "Cascadia Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
class TermView {
  constructor(id, link) {
    __publicField(this, "el", document.createElement("div"));
    __publicField(this, "term");
    /** For the search bar: which match of how many. */
    __publicField(this, "found", createStore({ index: -1, count: 0 }));
    /** What the on-screen keys hold down for the next key. */
    __publicField(this, "sticky", createStore({ ctrl: false, alt: false }));
    /** Shown over the terminal for a moment: its new size, or a bell. */
    __publicField(this, "flash", createStore({ size: "", bell: 0 }));
    __publicField(this, "fitter", new o());
    __publicField(this, "search", new ut$1());
    __publicField(this, "webgl");
    __publicField(this, "box");
    __publicField(this, "observer");
    __publicField(this, "fitTimer");
    __publicField(this, "sizeTimer");
    __publicField(this, "detach");
    __publicField(this, "unwritten", 0);
    __publicField(this, "waiting");
    /** On the page since a moment ago, and not told yet what size the terminal is. */
    __publicField(this, "arriving", false);
    /** The first screen after opening is not news. */
    __publicField(this, "settled", false);
    /** The search bar is open, and marks its match by selecting it. */
    __publicField(this, "finding", false);
    /** A mouse button is down in it: what is selected now, a person selects. */
    __publicField(this, "pointing", false);
    __publicField(this, "prefs");
    __publicField(this, "hooks");
    this.id = id;
    this.link = link;
    const { prefs, host } = link.state.get();
    this.prefs = prefs;
    this.el.className = "dt-xterm";
    this.term = new Dl({
      allowProposedApi: true,
      scrollback: prefs.scrollback,
      lineHeight: 1.2,
      macOptionClickForcesSelection: true,
      ...windows(host),
      // OSC 8 links. Without this xterm asks with the browser's own confirm() box.
      linkHandler: { activate: (e, uri) => this.follow(e, uri), allowNonHttpProtocols: false }
    });
    this.apply(prefs);
    this.term.loadAddon(this.fitter);
    this.term.loadAddon(this.search);
    this.term.loadAddon(new Ke());
    this.term.unicode.activeVersion = "11";
    this.term.loadAddon(new L$1((e, uri) => this.follow(e, uri)));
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
      this.fit();
      this.pointing = true;
      document.addEventListener("mouseup", () => setTimeout(() => this.pointing = false), { capture: true, once: true });
    }, true);
    this.el.addEventListener("paste", (e) => this.pasted(e), true);
    this.el.addEventListener("contextmenu", (e) => this.rightClick(e), true);
    this.el.addEventListener("focusin", () => {
      var _a2;
      (_a2 = this.hooks) == null ? void 0 : _a2.focused();
      this.fit();
    });
  }
  /** See server/session.ts: the server's copy of the screen answers a program's questions, and only it. */
  leaveAnswersToServer() {
    const { parser } = this.term;
    const yes = () => true;
    const isQuestion = (data) => data.split(";").includes("?");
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
    parser.registerOscHandler(52, yes);
  }
  /* --------------------------------------------------------- on the page */
  mount(box) {
    this.box = box;
    box.append(this.el);
    if (!this.term.element) this.term.open(this.el);
    try {
      const webgl = new xr$1();
      webgl.onContextLoss(() => {
        webgl.dispose();
        if (this.webgl === webgl) this.webgl = void 0;
      });
      this.term.loadAddon(webgl);
      this.webgl = webgl;
    } catch {
      this.webgl = void 0;
    }
    this.observer = new ResizeObserver(() => this.fitSoon());
    this.observer.observe(box);
    this.arriving = true;
    this.detach = this.link.attach(this.id, this);
    this.fit();
  }
  unmount() {
    var _a2, _b2, _c3;
    clearTimeout(this.fitTimer);
    this.endFind();
    (_a2 = this.observer) == null ? void 0 : _a2.disconnect();
    (_b2 = this.detach) == null ? void 0 : _b2.call(this);
    this.detach = void 0;
    (_c3 = this.webgl) == null ? void 0 : _c3.dispose();
    this.webgl = void 0;
    this.box = void 0;
    this.el.remove();
  }
  dispose() {
    var _a2;
    this.unmount();
    this.link.forget(this.id);
    this.term.dispose();
    (_a2 = this.waiting) == null ? void 0 : _a2.call(this);
  }
  focus() {
    this.term.focus();
  }
  apply(prefs) {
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
      minimumContrastRatio: isLight(scheme.background) ? 4.5 : 1
    });
    if (prefs.fontSize !== fontSize || prefs.fontFamily !== fontFamily) this.fitSoon();
  }
  /* --------------------------------------------------------------- size */
  fitSoon() {
    clearTimeout(this.fitTimer);
    this.fitTimer = setTimeout(() => this.fit(), FIT_MS);
  }
  /**
   * Ask for the size that fits here. The terminal itself changes only when the
   * server says so, in turn with the output, because what is on its way was
   * laid out for the old size. With two pages on one session the last one used
   * decides, and the other shows it at that size.
   */
  fit() {
    var _a2;
    if (!((_a2 = this.box) == null ? void 0 : _a2.clientWidth) || !this.box.clientHeight || document.visibilityState === "hidden") return;
    const size = this.fitter.proposeDimensions();
    if (!size || !Number.isFinite(size.cols) || !Number.isFinite(size.rows) || size.cols < 2 || size.rows < 1) return;
    if (size.cols !== this.term.cols || size.rows !== this.term.rows) this.link.resize(this.id, size.cols, size.rows);
  }
  resized(cols, rows) {
    this.arriving = false;
    resizeInTurn(this.term, cols, rows, () => {
      if (!this.settled) return;
      this.flash.set({ size: `${cols} × ${rows}` });
      clearTimeout(this.sizeTimer);
      this.sizeTimer = setTimeout(() => this.flash.set({ size: "" }), 900);
    });
  }
  /* ------------------------------------------------------------- output */
  snapshot(data, cols, rows) {
    const { arriving } = this;
    resetInTurn(this.term, cols, rows);
    const wait = this.output(data);
    if (arriving) this.term.write("", () => this.fit());
    setTimeout(() => this.settled = true, 500);
    return wait;
  }
  output(data) {
    this.arriving = false;
    this.unwritten += data.length;
    this.term.write(data, () => {
      var _a2;
      this.unwritten -= data.length;
      if (this.unwritten < BEHIND) {
        (_a2 = this.waiting) == null ? void 0 : _a2.call(this);
        this.waiting = void 0;
      }
    });
    if (this.unwritten >= BEHIND) return new Promise((resolve) => this.waiting = resolve);
  }
  bell() {
    this.flash.set(({ bell }) => ({ bell: bell + 1 }));
  }
  /** A program over there (vim, tmux) copies to the clipboard here. */
  copied(base64) {
    if (!document.hasFocus()) return;
    try {
      void copyText(new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))));
    } catch {
    }
  }
  /* -------------------------------------------------------------- input */
  type(data) {
    const { ctrl, alt } = this.sticky.get();
    if ((ctrl || alt) && data.length === 1) {
      this.sticky.set({ ctrl: false, alt: false });
      if (ctrl) data = String.fromCharCode(data.toUpperCase().charCodeAt(0) & 31);
      if (alt) data = `\x1B${data}`;
    }
    this.link.input(this.id, data);
  }
  /** From the on-screen keys. `cursor` is the last letter of an arrow, Home or End. */
  press(key) {
    this.fit();
    if (typeof key === "string") this.type(key);
    else this.type(`${this.term.modes.applicationCursorKeysMode ? "\x1BO" : "\x1B["}${key.cursor}`);
    this.term.scrollToBottom();
  }
  /** False keeps the key from the shell; the browser still acts on it unless it is prevented. */
  key(e) {
    var _a2;
    if (e.type === "keydown") this.fit();
    if (e.isComposing) return true;
    const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    const letter = letterOf(e);
    const copy = mod && !e.altKey && letter === "c" && (e.shiftKey || isMac || this.term.hasSelection()) || e.ctrlKey && !e.shiftKey && e.key === "Insert";
    if (copy) {
      if (e.type === "keydown") void this.copy();
      e.preventDefault();
      return false;
    }
    if (mod && !e.altKey && letter === "v" || e.shiftKey && !e.ctrlKey && e.key === "Insert") return false;
    const command = commandFor(e, isMac);
    if (command === void 0) return true;
    if (e.type === "keydown") (_a2 = this.hooks) == null ? void 0 : _a2.command(command);
    e.preventDefault();
    e.stopPropagation();
    return false;
  }
  async copy() {
    var _a2;
    const text = this.term.getSelection();
    if (!text) return;
    if (await copyText(text)) this.term.clearSelection();
    else (_a2 = this.hooks) == null ? void 0 : _a2.toast("The browser did not allow copying.");
  }
  /** Everything, scrollback included: for a phone, where there is no dragging a selection. */
  async copyAll() {
    var _a2;
    this.term.selectAll();
    const text = this.term.getSelection().trimEnd();
    this.term.clearSelection();
    (_a2 = this.hooks) == null ? void 0 : _a2.toast(await copyText(text) ? "Copied everything in this terminal." : "The browser did not allow copying.");
  }
  pasted(e) {
    var _a2;
    e.preventDefault();
    e.stopPropagation();
    void this.paste(((_a2 = e.clipboardData) == null ? void 0 : _a2.getData("text/plain")) ?? "");
  }
  async pasteFromClipboard() {
    var _a2;
    const text = await readClipboard();
    if (text === void 0) (_a2 = this.hooks) == null ? void 0 : _a2.toast(`The browser did not allow reading the clipboard. Press ${isMac ? "⌘V" : "Ctrl+V"} instead.`);
    else await this.paste(text);
  }
  async paste(raw) {
    const text = safePaste(raw);
    if (!text) return;
    const runs = /[\r\n]/.test(text.trimEnd()) && !this.term.modes.bracketedPasteMode;
    if (runs && this.prefs.confirmPaste && this.hooks && !await this.hooks.confirmPaste(text)) return this.focus();
    this.term.paste(text);
    this.focus();
  }
  rightClick(e) {
    var _a2;
    if (this.term.modes.mouseTrackingMode !== "none" && !e.shiftKey) return e.preventDefault();
    e.preventDefault();
    e.stopPropagation();
    if (this.prefs.rightClick === "paste") void (this.term.hasSelection() ? this.copy() : this.pasteFromClipboard());
    else (_a2 = this.hooks) == null ? void 0 : _a2.menu({ x: e.clientX, y: e.clientY });
  }
  follow(e, uri) {
    var _a2;
    const touch = matchMedia("(pointer: coarse)").matches;
    if (!touch && !(isMac ? e.metaKey : e.ctrlKey)) return (_a2 = this.hooks) == null ? void 0 : _a2.toast(`${isMac ? "⌘" : "Ctrl"}+click opens the link.`);
    if (/^https?:/i.test(uri)) window.open(uri, "_blank", "noopener,noreferrer");
  }
  /* --------------------------------------------------------------- find */
  find(text, opts) {
    if (!text) return this.endFind();
    this.finding = true;
    const options = {
      caseSensitive: opts.matchCase,
      regex: opts.regex,
      incremental: opts.typing,
      decorations: {
        matchBackground: "#8a6416",
        matchOverviewRuler: "#e5a33c",
        activeMatchBackground: "#e5a33c",
        activeMatchColorOverviewRuler: "#f5bb63"
      }
    };
    try {
      if (opts.back) this.search.findPrevious(text, options);
      else this.search.findNext(text, options);
    } catch {
      this.found.set({ index: -1, count: 0 });
    }
  }
  endFind() {
    this.finding = false;
    this.search.clearDecorations();
    this.found.set({ index: -1, count: 0 });
  }
}
function windows(host) {
  return host.windowsBuild ? { windowsPty: { backend: "conpty", buildNumber: host.windowsBuild } } : {};
}
function buildEnv(opts) {
  const link = new Link(opts.api, (m2) => opts.toast(m2, "error"));
  const views = /* @__PURE__ */ new Map();
  let { prefs } = link.state.get();
  const recolor = () => link.setColors(colorsOf(schemeFor(prefs.scheme)));
  recolor();
  link.state.subscribe(() => {
    const now = link.state.get();
    if (now.prefs !== prefs) {
      prefs = now.prefs;
      for (const v3 of views.values()) v3.apply(prefs);
      recolor();
    }
    if (!now.ready) return;
    for (const [id, view] of views) {
      if (now.sessions[id]) continue;
      views.delete(id);
      setTimeout(() => view.dispose(), 100);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") link.nudge();
  });
  window.addEventListener("online", link.nudge);
  return {
    ui: opts.ui,
    link,
    popouts: opts.popouts,
    toast: opts.toast,
    view(id) {
      let v3 = views.get(id);
      if (!v3) views.set(id, v3 = new TermView(id, link));
      return v3;
    },
    // A new object is a change to everything that reads the preferences, colours included.
    restyle: () => link.state.set((s15) => ({ prefs: { ...s15.prefs } }))
  };
}
const PALETTE_KEY = "dispatch-terminal:palette";
function leavePalette(vars) {
  try {
    localStorage.setItem(PALETTE_KEY, JSON.stringify(vars));
  } catch {
  }
}
const EnvContext = createContext(null);
function useEnv() {
  const env = useContext(EnvContext);
  if (!env) throw new Error("no terminal environment");
  return env;
}
const EMPTY = { tabs: [], active: "" };
function leaves(node) {
  return "s" in node ? [node.s] : [...leaves(node.a), ...leaves(node.b)];
}
const tabOf = (l2, s15) => l2.tabs.find((t) => leaves(t.root).includes(s15));
const activeTab = (l2) => l2.tabs.find((t) => t.id === l2.active);
function without(node, s15) {
  if ("s" in node) return node.s === s15 ? void 0 : node;
  const a = without(node.a, s15);
  const b2 = without(node.b, s15);
  return a && b2 ? { ...node, a, b: b2 } : a ?? b2;
}
function remove(l2, s15) {
  var _a2;
  const at2 = l2.tabs.findIndex((t) => leaves(t.root).includes(s15));
  const tab = l2.tabs[at2];
  if (!tab) return l2;
  const root = without(tab.root, s15);
  if (root) {
    const order = leaves(tab.root);
    const near = order[order.indexOf(s15) + 1] ?? order[order.indexOf(s15) - 1];
    const next = { ...tab, root, active: tab.active === s15 ? near : tab.active };
    return { ...l2, tabs: l2.tabs.map((t) => t === tab ? next : t) };
  }
  const tabs = l2.tabs.filter((t) => t !== tab);
  return { tabs, active: l2.active === tab.id ? ((_a2 = tabs[at2] ?? tabs[at2 - 1]) == null ? void 0 : _a2.id) ?? "" : l2.active };
}
function add(l2, s15, show = true) {
  if (tabOf(l2, s15)) return show ? focus(l2, s15) : l2;
  const tab = { id: s15, root: { s: s15 }, active: s15 };
  while (l2.tabs.some((t) => t.id === tab.id)) tab.id += "+";
  return { tabs: [...l2.tabs, tab], active: show || !l2.active ? tab.id : l2.active };
}
function focus(l2, s15) {
  const tab = tabOf(l2, s15);
  if (!tab) return l2;
  return { tabs: l2.tabs.map((t) => t === tab ? { ...t, active: s15 } : t), active: tab.id };
}
function split(l2, target, s15, dir) {
  if (target === s15 || !tabOf(l2, target)) return add(l2, s15);
  const base = remove(l2, s15);
  const put = (n) => {
    if ("s" in n) return n.s === target ? { dir, ratio: 0.5, a: n, b: { s: s15 } } : n;
    return { ...n, a: put(n.a), b: put(n.b) };
  };
  const tab = tabOf(base, target);
  return {
    tabs: base.tabs.map((t) => t === tab ? { ...t, root: put(t.root), active: s15 } : t),
    active: tab.id
  };
}
function setRatio(l2, tabId, path, ratio) {
  const r8 = Math.min(0.9, Math.max(0.1, ratio));
  const at2 = (n, p) => {
    if ("s" in n) return n;
    if (!p) return { ...n, ratio: r8 };
    return p[0] === "a" ? { ...n, a: at2(n.a, p.slice(1)) } : { ...n, b: at2(n.b, p.slice(1)) };
  };
  return { ...l2, tabs: l2.tabs.map((t) => t.id === tabId ? { ...t, root: at2(t.root, path) } : t) };
}
function moveTab(l2, id, to) {
  const tab = l2.tabs.find((t) => t.id === id);
  if (!tab) return l2;
  const tabs = l2.tabs.filter((t) => t !== tab);
  tabs.splice(to, 0, tab);
  return { ...l2, tabs };
}
function stepTab(l2, by) {
  const at2 = l2.tabs.findIndex((t) => t.id === l2.active);
  const next = l2.tabs[(at2 + by + l2.tabs.length) % l2.tabs.length];
  return next ? { ...l2, active: next.id } : l2;
}
function stepPane(l2, by) {
  const tab = activeTab(l2);
  if (!tab) return l2;
  const order = leaves(tab.root);
  return focus(l2, order[(order.indexOf(tab.active) + by + order.length) % order.length]);
}
function reconcile(l2, sessions) {
  let next = l2;
  for (const s15 of l2.tabs.flatMap((t) => leaves(t.root))) if (!sessions.includes(s15)) next = remove(next, s15);
  for (const s15 of sessions) if (!tabOf(next, s15)) next = add(next, s15, false);
  if (next.tabs.length && !activeTab(next)) next = { ...next, active: next.tabs[0].id };
  return next;
}
function parse(json) {
  try {
    const l2 = JSON.parse(json ?? "");
    const node = (n) => "s" in n ? typeof n.s === "string" : (n.dir === "row" || n.dir === "col") && typeof n.ratio === "number" && node(n.a) && node(n.b);
    const seen = /* @__PURE__ */ new Set();
    for (const t of l2.tabs) {
      if (typeof t.id !== "string" || !node(t.root)) return EMPTY;
      for (const s15 of leaves(t.root)) {
        if (seen.has(s15)) return EMPTY;
        seen.add(s15);
      }
    }
    return typeof l2.active === "string" ? l2 : EMPTY;
  } catch {
    return EMPTY;
  }
}
const m = window.__dispatch.deps["reactDom"];
const pick = (k3) => m[k3];
const createPortal = /* @__PURE__ */ pick("createPortal");
function Menu({ at: at2, end, parts, onClose }) {
  const { MenuItem } = useEnv().ui;
  const box = useRef(null);
  const [place, setPlace] = useState();
  const close = useRef(onClose);
  close.current = onClose;
  const before = useRef(document.activeElement);
  const rows = () => [...box.current.querySelectorAll("button:not([disabled])")];
  useLayoutEffect(() => {
    const { offsetWidth: w2, offsetHeight: h2 } = box.current;
    const left = end ? at2.x - w2 : at2.x;
    setPlace({
      left: Math.max(8, Math.min(left, innerWidth - w2 - 8)),
      top: Math.max(8, at2.y + h2 + 8 > innerHeight ? Math.min(at2.y - h2, innerHeight - h2 - 8) : at2.y)
    });
  }, [at2.x, at2.y, end]);
  const placed = !!place;
  useLayoutEffect(() => {
    var _a2;
    if (placed) (_a2 = rows()[0]) == null ? void 0 : _a2.focus({ preventScroll: true });
  }, [placed]);
  useEffect(() => {
    const onKey = (e) => {
      var _a2;
      const all = rows();
      const at22 = all.indexOf(document.activeElement);
      const go = { ArrowDown: at22 + 1, ArrowUp: at22 - 1 + all.length, Home: 0, End: all.length - 1 };
      if (e.key in go) (_a2 = all[go[e.key] % all.length]) == null ? void 0 : _a2.focus();
      else if (e.key === "Escape" || e.key === "Tab") close.current();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onDown = (e) => {
      var _a2;
      if (!((_a2 = box.current) == null ? void 0 : _a2.contains(e.target))) close.current();
    };
    const away = () => close.current();
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("blur", away);
    window.addEventListener("resize", away);
    return () => {
      var _a2;
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("blur", away);
      window.removeEventListener("resize", away);
      if (document.activeElement === document.body) (_a2 = before.current) == null ? void 0 : _a2.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    /* @__PURE__ */ jsx("div", { ref: box, className: "dt dt-menu", role: "menu", style: place ?? { left: 0, top: 0, visibility: "hidden" }, children: parts.map(
      (p, i8) => p === "line" ? /* @__PURE__ */ jsx("hr", {}, i8) : "heading" in p ? /* @__PURE__ */ jsx("p", { children: p.heading }, i8) : /* @__PURE__ */ jsx(
        MenuItem,
        {
          icon: p.icon,
          hint: p.hint,
          active: p.active,
          disabled: p.disabled,
          dense: !matchMedia("(pointer: coarse)").matches,
          onClick: () => {
            if (!p.stay) onClose();
            p.run();
          },
          children: p.label
        },
        i8
      )
    ) }),
    document.body
  );
}
const focusButton = (around) => {
  var _a2;
  return (_a2 = around == null ? void 0 : around.querySelector("button")) == null ? void 0 : _a2.focus();
};
function Pane({ session, focused, grab, staying, onFocus, onCommand, extra }) {
  const env = useEnv();
  const { link, ui: ui3 } = env;
  const view = env.view(session);
  const info = useStore(link.state, (s15) => s15.sessions[session]);
  const prefs = useStore(link.state, (s15) => s15.prefs);
  const box = useRef(null);
  const [finding, setFinding] = useState(0);
  const [menu, setMenu] = useState();
  const [paste, setPaste] = useState();
  const live = useRef({ onCommand, onFocus });
  live.current = { onCommand, onFocus };
  useLayoutEffect(() => {
    view.hooks = {
      command: (c) => {
        if (c === "find") setFinding((n) => n + 1);
        else if (c === "clear") link.clear(session);
        else live.current.onCommand(c);
      },
      menu: (at2) => setMenu({ at: at2, parts: [] }),
      confirmPaste: (text) => new Promise((answer2) => setPaste({ text, answer: answer2 })),
      toast: (m2) => env.toast(m2),
      focused: () => {
        var _a2, _b2;
        return (_b2 = (_a2 = live.current).onFocus) == null ? void 0 : _b2.call(_a2);
      }
    };
    view.mount(box.current);
    return () => {
      view.hooks = void 0;
      view.unmount();
    };
  }, [view, link, session, env]);
  useEffect(() => {
    if (focused && !(staying == null ? void 0 : staying.current)) view.focus();
  }, [view, focused, grab, staying]);
  const answer = (ok) => {
    paste == null ? void 0 : paste.answer(ok);
    setPaste(void 0);
  };
  const parts = () => [
    { label: "Copy", icon: /* @__PURE__ */ jsx(Copy, {}), hint: keyLabel("Ctrl+C", "⌘C"), disabled: !view.term.hasSelection(), run: () => void view.copy() },
    { label: "Paste", icon: /* @__PURE__ */ jsx(ClipboardPaste, {}), hint: keyLabel("Ctrl+V", "⌘V"), run: () => void view.pasteFromClipboard() },
    { label: "Select all", icon: /* @__PURE__ */ jsx(TextSelect, {}), run: () => view.term.selectAll() },
    { label: "Copy everything", icon: /* @__PURE__ */ jsx(CopyCheck, {}), run: () => void view.copyAll() },
    "line",
    { label: "Find", icon: /* @__PURE__ */ jsx(Search, {}), hint: keyLabel("Ctrl+Shift+F", "⌘F"), run: () => setFinding((n) => n + 1) },
    { label: "Clear", icon: /* @__PURE__ */ jsx(Eraser, {}), hint: keyLabel("Alt+Shift+K", "⌘K"), run: () => link.clear(session) },
    ...extra ?? []
  ];
  const background = schemeFor(prefs.scheme).background;
  return /* @__PURE__ */ jsxs("div", { className: "dt-pane", "data-focused": focused, style: { background }, children: [
    /* @__PURE__ */ jsx("div", { ref: box, className: "dt-box" }),
    /* @__PURE__ */ jsx(Overlay, { view }),
    finding > 0 && /* @__PURE__ */ jsx(
      FindBar,
      {
        view,
        asked: finding,
        onClose: () => {
          setFinding(0);
          view.endFind();
          view.focus();
        }
      }
    ),
    (info == null ? void 0 : info.status) === "exited" && /* @__PURE__ */ jsxs("div", { className: "dt-ended", role: "status", children: [
      /* @__PURE__ */ jsx("span", { className: "dt-dot", "data-bad": !!info.error || info.exitCode !== 0 }),
      /* @__PURE__ */ jsx("span", { className: "dt-grow", children: info.error ? `Could not start ${info.shellLabel}: ${info.error}` : `${info.shellLabel} ended with code ${info.exitCode ?? "unknown"}` }),
      /* @__PURE__ */ jsx(ui3.Button, { size: "sm", leftIcon: /* @__PURE__ */ jsx(RotateCw, { className: "size-3.5" }), onClick: () => (link.restart(session), view.focus()), children: "Start again" }),
      /* @__PURE__ */ jsx(ui3.Button, { size: "sm", variant: "ghost", onClick: () => void link.end(session), children: "Close" })
    ] }),
    menu && /* @__PURE__ */ jsx(Menu, { ...menu, parts: parts(), onClose: () => setMenu(void 0) }),
    paste && /* @__PURE__ */ jsx(
      ui3.Dialog,
      {
        open: true,
        onClose: () => answer(false),
        title: `Paste ${paste.text.trimEnd().split(/\r\n|\r|\n/).length} lines?`,
        icon: /* @__PURE__ */ jsx(ClipboardPaste, { className: "size-4" }),
        description: "This program runs each line as soon as it arrives.",
        footer: /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx(
            ui3.Button,
            {
              variant: "ghost",
              onClick: () => {
                link.setPrefs({ confirmPaste: false });
                answer(true);
              },
              children: "Paste, and don't ask again"
            }
          ),
          /* @__PURE__ */ jsx("span", { ref: focusButton, style: { display: "contents" }, children: /* @__PURE__ */ jsx(ui3.Button, { onClick: () => answer(false), children: "Cancel" }) }),
          /* @__PURE__ */ jsx(ui3.Button, { variant: "primary", onClick: () => answer(true), children: "Paste" })
        ] }),
        children: /* @__PURE__ */ jsx("pre", { className: "dt dt-preview", children: paste.text.slice(0, 5e3) })
      }
    ),
    /* @__PURE__ */ jsx(TouchKeys, { view, onMenu: (at2) => setMenu({ at: at2, parts: [] }) })
  ] });
}
function Overlay({ view }) {
  const { size, bell } = useStore(view.flash, (f) => f);
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    size && /* @__PURE__ */ jsx("div", { className: "dt-size", children: size }),
    bell > 0 && /* @__PURE__ */ jsx("div", { className: "dt-bell" }, bell)
  ] });
}
function FindBar({ view, asked, onClose }) {
  const { IconButton } = useEnv().ui;
  const [text, setText] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [regex, setRegex] = useState(false);
  const input = useRef(null);
  useLayoutEffect(() => {
    input.current.focus();
    input.current.select();
  }, [asked]);
  const { index, count } = useStore(view.found, (f) => f);
  const go = useCallback(
    (back, typing = false) => view.find(text, { back, matchCase, regex, typing }),
    [view, text, matchCase, regex]
  );
  useEffect(() => go(false, true), [go]);
  return /* @__PURE__ */ jsxs(
    "div",
    {
      className: "dt-find",
      role: "search",
      onKeyDown: (e) => {
        if (e.key === "Enter") go(e.shiftKey);
        else if (e.key === "Escape") onClose();
        else return;
        e.preventDefault();
        e.stopPropagation();
      },
      children: [
        /* @__PURE__ */ jsx(Search, { className: "dt-icon" }),
        /* @__PURE__ */ jsx(
          "input",
          {
            ref: input,
            "aria-label": "Find in this terminal",
            placeholder: "Find",
            spellCheck: false,
            value: text,
            onChange: (e) => setText(e.target.value)
          }
        ),
        /* @__PURE__ */ jsx("span", { className: "dt-count", "data-none": !!text && !count, children: text ? count ? `${index + 1}/${count}` : "none" : "" }),
        /* @__PURE__ */ jsx(IconButton, { tip: "Match case", active: matchCase, "aria-pressed": matchCase, onClick: () => setMatchCase(!matchCase), children: /* @__PURE__ */ jsx(CaseSensitive, {}) }),
        /* @__PURE__ */ jsx(IconButton, { tip: "Regular expression", active: regex, "aria-pressed": regex, onClick: () => setRegex(!regex), children: /* @__PURE__ */ jsx(Regex, {}) }),
        /* @__PURE__ */ jsx(IconButton, { tip: "Previous (Shift+Enter)", disabled: !count, onClick: () => go(true), children: /* @__PURE__ */ jsx(ArrowUp, {}) }),
        /* @__PURE__ */ jsx(IconButton, { tip: "Next (Enter)", disabled: !count, onClick: () => go(false), children: /* @__PURE__ */ jsx(ArrowDown, {}) }),
        /* @__PURE__ */ jsx(IconButton, { tip: "Close (Esc)", onClick: onClose, children: /* @__PURE__ */ jsx(X$2, {}) })
      ]
    }
  );
}
function TouchKeys({ view, onMenu }) {
  const { Button } = useEnv().ui;
  const sticky = useStore(view.sticky, (s15) => s15);
  const key = (label, press, pressed) => /* @__PURE__ */ jsx(Button, { size: "sm", variant: pressed ? "primary" : "ghost", "aria-pressed": pressed, onClick: press, children: label }, label);
  return (
    // Not letting the press take the focus is what keeps the keyboard up.
    /* @__PURE__ */ jsxs("div", { className: "dt-keys", onPointerDown: (e) => e.preventDefault(), onMouseDown: (e) => e.preventDefault(), children: [
      key("Esc", () => view.press("\x1B")),
      key("Tab", () => view.press("	")),
      key("Ctrl", () => view.sticky.set(({ ctrl }) => ({ ctrl: !ctrl })), sticky.ctrl),
      key("Alt", () => view.sticky.set(({ alt }) => ({ alt: !alt })), sticky.alt),
      key("^C", () => view.press("")),
      key("↑", () => view.press({ cursor: "A" })),
      key("↓", () => view.press({ cursor: "B" })),
      key("←", () => view.press({ cursor: "D" })),
      key("→", () => view.press({ cursor: "C" })),
      ["|", "~", "/", "-"].map((c) => key(c, () => view.press(c))),
      key("Paste", () => void view.pasteFromClipboard()),
      key("More", () => onMenu({ x: innerWidth, y: innerHeight - 60 }))
    ] })
  );
}
function PoppedOut({ session, background }) {
  const { ui: ui3, popouts } = useEnv();
  return /* @__PURE__ */ jsxs("div", { className: "dt-pane dt-away", style: { background }, children: [
    /* @__PURE__ */ jsx(SquareArrowOutUpRight, {}),
    /* @__PURE__ */ jsx("p", { children: "This terminal is in its own window." }),
    /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx(ui3.Button, { size: "sm", variant: "primary", onClick: () => popouts.front(session), children: "Show the window" }),
      /* @__PURE__ */ jsx(ui3.Button, { size: "sm", onClick: () => popouts.back(session), children: "Bring it back" })
    ] })
  ] });
}
const RELOAD_MS = 700;
const MAX_WINDOWS = 3;
const channel = () => new BroadcastChannel("dispatch-terminal");
class Popouts {
  constructor(url) {
    __publicField(this, "out", createStore({ sessions: {} }));
    __publicField(this, "bus", channel());
    __publicField(this, "windows", /* @__PURE__ */ new Map());
    __publicField(this, "leaving", /* @__PURE__ */ new Map());
    this.url = url;
    this.bus.onmessage = (e) => {
      const m2 = e.data;
      if (m2.t === "here") this.mark(m2.s);
      if (m2.t === "gone") {
        clearTimeout(this.leaving.get(m2.s));
        this.leaving.set(m2.s, setTimeout(() => this.unmark(m2.s), RELOAD_MS));
      }
    };
    this.bus.postMessage({ t: "who" });
    setInterval(() => {
      for (const [s15, w2] of this.windows) if (w2.closed) this.unmark(s15);
    }, 1e3);
  }
  mark(s15) {
    clearTimeout(this.leaving.get(s15));
    this.leaving.delete(s15);
    if (!this.out.get().sessions[s15]) this.out.set((st2) => ({ sessions: { ...st2.sessions, [s15]: true } }));
  }
  unmark(s15) {
    this.leaving.delete(s15);
    this.windows.delete(s15);
    this.out.set(({ sessions: { [s15]: _3, ...sessions } }) => ({ sessions }));
  }
  /** Why it did not open, if it did not. Must be called from a click. */
  open(s15) {
    const { sessions } = this.out.get();
    if (!sessions[s15] && Object.keys(sessions).length >= MAX_WINDOWS) return "full";
    const installed = ["window-controls-overlay", "standalone", "minimal-ui"].some((m2) => matchMedia(`(display-mode: ${m2})`).matches);
    const w2 = window.open(`${this.url}#${encodeURIComponent(s15)}`, `dt-${s15}`, installed ? void 0 : "popup=yes,width=940,height=600");
    if (!w2) return "blocked";
    this.windows.set(s15, w2);
    this.mark(s15);
    return void 0;
  }
  front(s15) {
    const w2 = this.windows.get(s15);
    if (w2 && !w2.closed) w2.focus();
    else this.bus.postMessage({ t: "front", s: s15 });
  }
  back(s15) {
    var _a2;
    this.bus.postMessage({ t: "back", s: s15 });
    (_a2 = this.windows.get(s15)) == null ? void 0 : _a2.close();
    this.unmark(s15);
  }
}
function SettingsDialog({ ui: ui3, link, onClose }) {
  const { Dialog, Field, Select, Toggle, Button } = ui3;
  const { prefs, host } = useStore(link.state, (s15) => s15);
  const set = (patch) => link.setPrefs(patch);
  const scheme = schemeFor(prefs.scheme);
  return /* @__PURE__ */ jsx(
    Dialog,
    {
      open: true,
      onClose,
      title: "Terminal settings",
      icon: /* @__PURE__ */ jsx(Settings2, { className: "size-4" }),
      description: "For every terminal, on every device.",
      footer: /* @__PURE__ */ jsx(Button, { variant: "primary", onClick: onClose, children: "Done" }),
      children: /* @__PURE__ */ jsxs("div", { className: "dt dt-settings", children: [
        /* @__PURE__ */ jsxs("div", { className: "dt-sample", style: { background: scheme.background, color: scheme.foreground, fontSize: prefs.fontSize }, "aria-hidden": true, children: [
          /* @__PURE__ */ jsx("span", { style: { color: scheme.green }, children: "~/code" }),
          " ",
          /* @__PURE__ */ jsx("span", { style: { color: scheme.magenta }, children: "main" }),
          " ",
          /* @__PURE__ */ jsx("span", { style: { color: scheme.cursor }, children: "❯" }),
          " git status",
          /* @__PURE__ */ jsx("br", {}),
          /* @__PURE__ */ jsx("span", { style: { color: scheme.red }, children: "modified" }),
          " ",
          /* @__PURE__ */ jsx("span", { style: { color: scheme.blue }, children: "src/" }),
          /* @__PURE__ */ jsx("span", { style: { color: scheme.yellow }, children: "app.ts" }),
          " ",
          /* @__PURE__ */ jsx("span", { style: { color: scheme.cyan }, children: "+12" })
        ] }),
        /* @__PURE__ */ jsx(Field, { label: "Colours", children: /* @__PURE__ */ jsx(Select, { options: SCHEMES.map((s15) => ({ value: s15.id, label: s15.label })), value: prefs.scheme, onChange: (scheme2) => set({ scheme: scheme2 }) }) }),
        /* @__PURE__ */ jsx(Field, { label: "Default shell", children: /* @__PURE__ */ jsx(
          Select,
          {
            options: host.shells.map((s15) => ({ value: s15.id, label: s15.label })),
            value: host.defaultShell,
            onChange: (defaultShell) => set({ defaultShell })
          }
        ) }),
        /* @__PURE__ */ jsx(Field, { label: "Font size", children: /* @__PURE__ */ jsx(
          Select,
          {
            options: [.../* @__PURE__ */ new Set([10, 11, 12, 13, 14, 15, 16, 18, 20, 24, prefs.fontSize])].sort((a, b2) => a - b2).map((n) => ({ value: String(n), label: `${n} px` })),
            value: String(prefs.fontSize),
            onChange: (n) => set({ fontSize: Number(n) })
          }
        ) }),
        /* @__PURE__ */ jsx(Field, { label: "Cursor", children: /* @__PURE__ */ jsx(
          Select,
          {
            options: [
              { value: "bar", label: "Bar" },
              { value: "block", label: "Block" },
              { value: "underline", label: "Underline" }
            ],
            value: prefs.cursorStyle,
            onChange: (v3) => set({ cursorStyle: v3 })
          }
        ) }),
        /* @__PURE__ */ jsx(Field, { label: "Right click", children: /* @__PURE__ */ jsx(
          Select,
          {
            options: [
              { value: "menu", label: "Opens a menu" },
              { value: "paste", label: "Copies or pastes" }
            ],
            value: prefs.rightClick,
            onChange: (v3) => set({ rightClick: v3 })
          }
        ) }),
        /* @__PURE__ */ jsxs("div", { className: "dt-toggles", children: [
          /* @__PURE__ */ jsx(Toggle, { label: "Blink the cursor", checked: prefs.cursorBlink, onChange: (cursorBlink) => set({ cursorBlink }) }),
          /* @__PURE__ */ jsx(Toggle, { label: "Copy on select", checked: prefs.copyOnSelect, onChange: (copyOnSelect) => set({ copyOnSelect }) }),
          /* @__PURE__ */ jsx(Toggle, { label: "Ask before pasting several lines", checked: prefs.confirmPaste, onChange: (confirmPaste) => set({ confirmPaste }) })
        ] })
      ] })
    }
  );
}
const LOOK = {
  powershell: [">_", "var(--p-cat-1)"],
  cmd: ["C:", "var(--p-cat-6)"],
  bash: ["$_", "var(--p-cat-7)"],
  zsh: ["%_", "var(--p-cat-2)"],
  fish: ["><", "var(--p-cat-3)"],
  linux: ["~$", "var(--p-cat-5)"],
  other: ["#_", "var(--p-text-muted)"]
};
function ShellIcon({ kind, big }) {
  const [glyph, color] = LOOK[kind] ?? LOOK.other;
  return /* @__PURE__ */ jsx("span", { className: "dt-shell", "data-big": big, style: { color }, "aria-hidden": true, children: glyph });
}
function cleanTitle(title) {
  const t = title.replace(/^(administrator|select):?\s+/i, "").replace(/^MINGW(32|64):/, "").trim();
  const exe = /^"?(?:[a-z]:)?[\\/].*[\\/]([^\\/]+?)\.exe"?$/i.exec(t);
  if (exe) return "";
  const dir = /^(?:~|[a-z]:)?[\\/](?:[^\\/]+[\\/])*([^\\/]+)[\\/]?$/i.exec(t);
  return dir && !/\s-/.test(t) ? dir[1] : t;
}
function titleOf(s15) {
  return s15.name || cleanTitle(s15.title) || s15.shellLabel;
}
function createLayouts(prefix) {
  const stores = /* @__PURE__ */ new Map();
  return (project) => {
    let store = stores.get(project);
    if (!store) {
      const key = `${prefix}:${project}`;
      let saved = null;
      try {
        saved = localStorage.getItem(key);
      } catch {
      }
      store = createStore({ layout: parse(saved) });
      const s15 = store;
      s15.subscribe(() => {
        try {
          localStorage.setItem(key, JSON.stringify(s15.get().layout));
        } catch {
        }
      });
      stores.set(project, store);
    }
    return store;
  };
}
const LINGER_MS = 2e4;
let closing;
function TerminalPage({ project, store, ui: ui3 }) {
  const env = useEnv();
  const { link, popouts } = env;
  const { status, problem, ready, sessions, ending, prefs, host } = useStore(link.state, (s15) => s15);
  const out = useStore(popouts.out, (s15) => s15.sessions);
  const saved = useStore(store, (s15) => s15.layout);
  const [making, setMaking] = useState(0);
  const [grab, setGrab] = useState(0);
  const [menu, setMenu] = useState();
  const [settings, setSettings] = useState(false);
  const [renaming, setRenaming] = useState();
  const stage = useRef(null);
  useEffect(() => {
    clearTimeout(closing);
    link.open();
    return () => void (closing = setTimeout(() => link.close(), LINGER_MS));
  }, [link]);
  const mine = useMemo(
    // One that is being closed has left the layout, and would be given a new tab until it is gone.
    () => Object.values(sessions).filter((s15) => s15.projectId === project.id && !ending[s15.id]).sort((a, b2) => a.createdAt - b2.createdAt),
    [sessions, ending, project.id]
  );
  const layout = useMemo(() => {
    if (!ready) return EMPTY;
    const placed = new Set(saved.tabs.flatMap((t) => leaves(t.root)));
    return reconcile(saved, mine.filter((s15) => !making || placed.has(s15.id)).map((s15) => s15.id));
  }, [ready, saved, mine, making]);
  const now = useRef(layout);
  now.current = layout;
  const staying = useRef(false);
  const change = (fn2, stay = false) => {
    now.current = fn2(now.current);
    store.set({ layout: now.current });
    staying.current = stay;
    if (!stay) setGrab((n) => n + 1);
  };
  useEffect(() => void (staying.current = false));
  const tab = activeTab(layout);
  const active = tab == null ? void 0 : tab.active;
  const start = async (shell, beside) => {
    if (ready) change((l2) => l2, true);
    setMaking((n) => n + 1);
    try {
      const near = beside && sessions[beside.s];
      const made = await link.create({
        project: project.id,
        // Beside a terminal means like it: the same shell, in the same place.
        shell: shell ?? (near == null ? void 0 : near.shell),
        cwd: near == null ? void 0 : near.cwd,
        ...guessSize(stage.current, prefs.fontSize, beside == null ? void 0 : beside.dir)
      });
      change((l2) => beside ? split(l2, beside.s, made.id, beside.dir) : add(l2, made.id));
    } catch (err) {
      env.toast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setMaking((n) => n - 1);
    }
  };
  const split$1 = (dir) => active && void start(void 0, { s: active, dir });
  const close = (s15) => {
    change((l2) => remove(l2, s15));
    void link.end(s15);
  };
  const popOut = (s15) => {
    const problem2 = popouts.open(s15);
    if (problem2 === "blocked") env.toast("The browser blocked the window. Allow pop-ups for Dispatch and try again.", "error");
    if (problem2 === "full") env.toast(`${MAX_WINDOWS} terminals can be in windows of their own at once. Bring one back first.`);
  };
  const command = (c) => {
    var _a2;
    if (typeof c === "object") return change((l2) => l2.tabs[c.tab] ? { ...l2, active: l2.tabs[c.tab].id } : l2);
    const size = (n) => link.setPrefs({ fontSize: Math.min(32, Math.max(8, n)) });
    const run = {
      new: () => void start(),
      "split-row": () => split$1("row"),
      "split-col": () => split$1("col"),
      close: () => active && close(active),
      "next-tab": () => change((l2) => stepTab(l2, 1)),
      "prev-tab": () => change((l2) => stepTab(l2, -1)),
      "next-pane": () => change((l2) => stepPane(l2, 1)),
      "font-up": () => size(prefs.fontSize + 1),
      "font-down": () => size(prefs.fontSize - 1),
      "font-reset": () => size(13)
    };
    (_a2 = run[c]) == null ? void 0 : _a2.call(run);
  };
  const paneParts = (s15) => {
    var _a2;
    return [
      "line",
      { label: "Split right", icon: /* @__PURE__ */ jsx(Columns2, {}), hint: keyLabel("Alt+Shift+D", "⌥⇧D"), run: () => void start(void 0, { s: s15, dir: "row" }) },
      { label: "Split down", icon: /* @__PURE__ */ jsx(Rows2, {}), hint: keyLabel("Alt+Shift+S", "⌥⇧S"), run: () => void start(void 0, { s: s15, dir: "col" }) },
      // Of the tab it is on, which a menu on the tab strip has only just shown.
      ...leaves(((_a2 = tabOf(layout, s15)) == null ? void 0 : _a2.root) ?? { s: s15 }).length > 1 ? [{ label: "Move to its own tab", icon: /* @__PURE__ */ jsx(Plus, {}), run: () => change((l2) => add(remove(l2, s15), s15)) }] : [],
      { label: "Open in a window", icon: /* @__PURE__ */ jsx(SquareArrowOutUpRight, {}), run: () => popOut(s15) },
      { label: "Rename", icon: /* @__PURE__ */ jsx(Pencil, {}), run: () => {
        var _a3;
        return setRenaming((_a3 = tabOf(layout, s15)) == null ? void 0 : _a3.id);
      } },
      "line",
      { label: "Close", icon: /* @__PURE__ */ jsx(X$2, {}), hint: keyLabel("Alt+Shift+W", "⌥⇧W"), run: () => close(s15) }
    ];
  };
  const newMenu = (el2) => {
    const r8 = el2.getBoundingClientRect();
    setMenu({
      at: { x: r8.left, y: r8.bottom + 4 },
      parts: [
        { heading: "New terminal" },
        ...host.shells.map((s15) => ({
          label: s15.label,
          icon: /* @__PURE__ */ jsx(ShellIcon, { kind: s15.kind }),
          hint: s15.id === host.defaultShell ? "default" : void 0,
          run: () => void start(s15.id)
        })),
        "line",
        { label: "Settings…", icon: /* @__PURE__ */ jsx(Settings2, {}), run: () => setSettings(true) }
      ]
    });
  };
  const draw = (node, tabId, path = "") => {
    if ("s" in node) {
      const { s: s15 } = node;
      const background = schemeFor(prefs.scheme).background;
      if (out[s15]) return /* @__PURE__ */ jsx(PoppedOut, { session: s15, background }, s15);
      return /* @__PURE__ */ jsx(
        Pane,
        {
          session: s15,
          focused: s15 === active,
          grab,
          staying,
          onFocus: () => {
            var _a2;
            if (((_a2 = now.current.tabs.find((t) => t.id === tabId)) == null ? void 0 : _a2.active) !== s15) change((l2) => focus(l2, s15));
          },
          onCommand: command,
          extra: paneParts(s15)
        },
        s15
      );
    }
    return /* @__PURE__ */ jsxs(Split, { dir: node.dir, ratio: node.ratio, onRatio: (r8) => change((l2) => setRatio(l2, tabId, path, r8), true), children: [
      draw(node.a, tabId, `${path}a`),
      draw(node.b, tabId, `${path}b`)
    ] }, path);
  };
  const { IconButton } = ui3;
  return /* @__PURE__ */ jsxs("div", { className: "dt dt-page", children: [
    tab && /* @__PURE__ */ jsxs("div", { className: "dt-bar", children: [
      /* @__PURE__ */ jsx(
        Tabs,
        {
          layout,
          sessions,
          out,
          link,
          renaming,
          onRename: setRenaming,
          onShow: (id, stay) => change((l2) => ({ ...l2, active: id }), stay),
          onMove: (id, to) => change((l2) => moveTab(l2, id, to)),
          onClose: (t) => leaves(t.root).forEach(close),
          onMenu: (at2, t) => setMenu({ at: at2, parts: paneParts(t.active).slice(1) })
        }
      ),
      /* @__PURE__ */ jsx(IconButton, { tip: `New terminal (${keyLabel("Alt+Shift+N", "⌥⇧N")})`, onClick: () => void start(), children: /* @__PURE__ */ jsx(Plus, {}) }),
      /* @__PURE__ */ jsx(IconButton, { tip: "Choose a shell", "aria-label": "Choose a shell", onClick: (e) => newMenu(e.currentTarget), children: /* @__PURE__ */ jsx(ChevronDown, {}) }),
      /* @__PURE__ */ jsx("span", { className: "dt-grow" }),
      /* @__PURE__ */ jsxs("span", { className: "dt-wide", children: [
        /* @__PURE__ */ jsx(IconButton, { tip: `Split right (${keyLabel("Alt+Shift+D", "⌥⇧D")})`, onClick: () => split$1("row"), children: /* @__PURE__ */ jsx(Columns2, {}) }),
        /* @__PURE__ */ jsx(IconButton, { tip: `Split down (${keyLabel("Alt+Shift+S", "⌥⇧S")})`, onClick: () => split$1("col"), children: /* @__PURE__ */ jsx(Rows2, {}) }),
        /* @__PURE__ */ jsx(
          IconButton,
          {
            tip: `Find (${keyLabel("Ctrl+Shift+F", "⌘F")})`,
            disabled: !active || out[active],
            onClick: () => {
              var _a2;
              return active && ((_a2 = env.view(active).hooks) == null ? void 0 : _a2.command("find"));
            },
            children: /* @__PURE__ */ jsx(Search, {})
          }
        ),
        /* @__PURE__ */ jsx(IconButton, { tip: "Open in a window", disabled: !active, onClick: () => active && popOut(active), children: /* @__PURE__ */ jsx(SquareArrowOutUpRight, {}) })
      ] }),
      /* @__PURE__ */ jsx(
        IconButton,
        {
          tip: "More",
          onClick: (e) => {
            const r8 = e.currentTarget.getBoundingClientRect();
            setMenu({
              at: { x: r8.right, y: r8.bottom + 4 },
              end: true,
              parts: [
                ...active ? paneParts(active).slice(1) : [],
                "line",
                { label: "Settings…", icon: /* @__PURE__ */ jsx(Settings2, {}), run: () => setSettings(true) }
              ]
            });
          },
          children: /* @__PURE__ */ jsx(EllipsisVertical, {})
        }
      )
    ] }),
    /* @__PURE__ */ jsxs("div", { ref: stage, className: "dt-stage", children: [
      tab ? draw(tab.root, tab.id) : /* @__PURE__ */ jsx(Launcher, { project, busy: !ready || making > 0, waiting: !ready, problem, onStart: (s15) => void start(s15) }),
      status === "lost" && ready && /* @__PURE__ */ jsxs("div", { className: "dt-lost", role: "status", children: [
        /* @__PURE__ */ jsx("i", {}),
        " ",
        problem ?? "Reconnecting…"
      ] })
    ] }),
    menu && /* @__PURE__ */ jsx(Menu, { ...menu, onClose: () => setMenu(void 0) }),
    settings && /* @__PURE__ */ jsx(SettingsDialog, { ui: ui3, link, onClose: () => setSettings(false) })
  ] });
}
function guessSize(stage, font, dir) {
  const w2 = (((stage == null ? void 0 : stage.clientWidth) ?? 800) - 40) / (dir === "row" ? 2 : 1);
  const h2 = (((stage == null ? void 0 : stage.clientHeight) ?? 500) - 32) / (dir === "col" ? 2 : 1);
  return { cols: Math.max(20, Math.floor(w2 / (font * 0.6))), rows: Math.max(5, Math.floor(h2 / (font * 1.58))) };
}
function Tabs({ layout, sessions, out, link, renaming, onRename, onShow, onMove, onClose, onMenu }) {
  const { IconButton } = useEnv().ui;
  const unread = useStore(link.state, (s15) => s15.unread);
  const [dragged, setDragged] = useState();
  const strip = useRef(null);
  useEffect(() => {
    var _a2, _b2;
    (_b2 = (_a2 = strip.current) == null ? void 0 : _a2.querySelector('[aria-selected="true"]')) == null ? void 0 : _b2.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [layout.active, layout.tabs.length]);
  return /* @__PURE__ */ jsx(
    "div",
    {
      ref: strip,
      className: "dt-tabs",
      role: "tablist",
      "aria-label": "Terminals",
      onWheel: (e) => void (e.currentTarget.scrollLeft += e.deltaY),
      children: layout.tabs.map((t, i8) => {
        const s15 = sessions[t.active];
        if (!s15) return null;
        const all = leaves(t.root);
        const selected = t.id === layout.active;
        const news = selected ? void 0 : all.some((x) => unread[x] === "bell") ? "bell" : all.some((x) => unread[x]) ? "output" : void 0;
        const title = titleOf(s15);
        return /* @__PURE__ */ jsxs(
          "div",
          {
            role: "tab",
            "aria-selected": selected,
            tabIndex: selected ? 0 : -1,
            className: "dt-tab",
            "data-tab": t.id,
            "data-dragged": dragged === t.id,
            "data-ended": s15.status === "exited",
            title: `${title}
${s15.shellLabel} in ${s15.cwd}`,
            draggable: renaming !== t.id,
            onDragStart: (e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", title);
              setDragged(t.id);
            },
            onDragOver: (e) => {
              if (!dragged) return;
              e.preventDefault();
              if (dragged !== t.id) onMove(dragged, i8);
            },
            onDragEnd: () => setDragged(void 0),
            onClick: () => onShow(t.id),
            onDoubleClick: () => onRename(t.id),
            onAuxClick: (e) => e.button === 1 && onClose(t),
            onContextMenu: (e) => {
              e.preventDefault();
              onShow(t.id);
              onMenu({ x: e.clientX, y: e.clientY }, t);
            },
            onKeyDown: (e) => {
              var _a2;
              if (e.target !== e.currentTarget) return;
              const to = e.key === "ArrowRight" ? i8 + 1 : e.key === "ArrowLeft" ? i8 - 1 : -1;
              if (e.key === "Enter" || e.key === " ") onShow(t.id);
              else if (e.key === "F2") onRename(t.id);
              else if (e.key === "Delete") onClose(t);
              else if (layout.tabs[to]) {
                const { id } = layout.tabs[to];
                onShow(id, true);
                (_a2 = [...strip.current.querySelectorAll("[data-tab]")].find((el2) => el2.dataset.tab === id)) == null ? void 0 : _a2.focus();
              } else return;
              e.preventDefault();
            },
            children: [
              /* @__PURE__ */ jsx(ShellIcon, { kind: s15.shellKind }),
              renaming === t.id ? /* @__PURE__ */ jsx(
                "input",
                {
                  autoFocus: true,
                  "aria-label": "Name",
                  defaultValue: s15.name ?? "",
                  placeholder: titleOf({ ...s15, name: void 0 }),
                  onFocus: (e) => e.target.select(),
                  onClick: (e) => e.stopPropagation(),
                  onDoubleClick: (e) => e.stopPropagation(),
                  onAuxClick: (e) => e.stopPropagation(),
                  onContextMenu: (e) => e.stopPropagation(),
                  onBlur: (e) => {
                    onRename(void 0);
                    if (e.target.value.trim() !== (s15.name ?? "")) link.rename(s15.id, e.target.value.trim());
                  },
                  onKeyDown: (e) => {
                    e.stopPropagation();
                    if (e.key === "Escape") e.currentTarget.value = s15.name ?? "";
                    if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                  }
                }
              ) : /* @__PURE__ */ jsx("span", { className: "dt-title", children: title }),
              all.length > 1 && /* @__PURE__ */ jsx("span", { className: "dt-many", children: all.length }),
              all.some((x) => out[x]) && /* @__PURE__ */ jsx(SquareArrowOutUpRight, { className: "dt-icon", "aria-label": "in its own window" }),
              news && /* @__PURE__ */ jsx("span", { className: "dt-dot", "data-bell": news === "bell", "aria-label": news === "bell" ? "wants attention" : "new output" }),
              /* @__PURE__ */ jsx("span", { className: "dt-x", onClick: (e) => e.stopPropagation(), onDoubleClick: (e) => e.stopPropagation(), children: /* @__PURE__ */ jsx(IconButton, { "aria-label": `Close ${title}`, onClick: () => onClose(t), children: /* @__PURE__ */ jsx(X$2, {}) }) })
            ]
          },
          t.id
        );
      })
    }
  );
}
function Split({ dir, ratio, onRatio, children }) {
  const box = useRef(null);
  const drag = (e) => {
    if (e.type === "pointerdown") {
      e.preventDefault();
      return e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r8 = box.current.getBoundingClientRect();
    onRatio(dir === "row" ? (e.clientX - r8.left) / r8.width : (e.clientY - r8.top) / r8.height);
  };
  return /* @__PURE__ */ jsxs("div", { ref: box, className: "dt-split", "data-dir": dir, style: { "--a": `${ratio}fr`, "--b": `${1 - ratio}fr` }, children: [
    children[0],
    /* @__PURE__ */ jsx(
      "div",
      {
        className: "dt-handle",
        role: "separator",
        tabIndex: 0,
        "aria-label": "Resize",
        "aria-orientation": dir === "row" ? "vertical" : "horizontal",
        "aria-valuenow": Math.round(ratio * 100),
        onPointerDown: drag,
        onPointerMove: drag,
        onDoubleClick: () => onRatio(0.5),
        onKeyDown: (e) => {
          const by = { ArrowLeft: -0.03, ArrowUp: -0.03, ArrowRight: 0.03, ArrowDown: 0.03 }[e.key];
          if (!by) return;
          e.preventDefault();
          onRatio(ratio + by);
        }
      }
    ),
    children[1]
  ] });
}
function Launcher({ project, busy, waiting, problem, onStart }) {
  const env = useEnv();
  const { Button } = env.ui;
  const host = useStore(env.link.state, (s15) => s15.host);
  const shells = [...host.shells].sort((a, b2) => Number(b2.id === host.defaultShell) - Number(a.id === host.defaultShell));
  const list = useRef(null);
  useEffect(() => {
    var _a2, _b2;
    (_b2 = (_a2 = list.current) == null ? void 0 : _a2.querySelector("button")) == null ? void 0 : _b2.focus({ preventScroll: true });
  }, [host.shells.length > 0]);
  return /* @__PURE__ */ jsxs("div", { className: "dt-launch", children: [
    /* @__PURE__ */ jsxs("div", { className: "dt-mark", "aria-hidden": true, children: [
      /* @__PURE__ */ jsx("b", { children: "❯" }),
      /* @__PURE__ */ jsx("i", {})
    ] }),
    /* @__PURE__ */ jsx("h2", { children: waiting ? problem ?? "Connecting…" : "Start a terminal" }),
    /* @__PURE__ */ jsx("p", { children: project.repoPath ?? "in your home folder" }),
    /* @__PURE__ */ jsx("div", { ref: list, className: "dt-shells", children: shells.map((s15) => /* @__PURE__ */ jsxs(Button, { disabled: busy, className: "dt-card", onClick: () => onStart(s15.id), children: [
      /* @__PURE__ */ jsx(ShellIcon, { kind: s15.kind, big: true }),
      /* @__PURE__ */ jsx("span", { children: s15.label }),
      s15.id === host.defaultShell && /* @__PURE__ */ jsx("kbd", { children: "Enter" })
    ] }, s15.id)) })
  ] });
}
const xterm = `/**
 * Copyright (c) 2014 The xterm.js authors. All rights reserved.
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * https://github.com/chjj/term.js
 * @license MIT
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 *   The original design remains. The terminal itself
 *   has been extended to include xterm CSI codes, among
 *   other features.
 */

/**
 *  Default styles for xterm.js
 */

.xterm {
    cursor: text;
    position: relative;
    user-select: none;
    -ms-user-select: none;
    -webkit-user-select: none;
}

.xterm.focus,
.xterm:focus {
    outline: none;
}

.xterm .xterm-helpers {
    position: absolute;
    top: 0;
    /**
     * The z-index of the helpers must be higher than the canvases in order for
     * IMEs to appear on top.
     */
    z-index: 5;
}

.xterm .xterm-helper-textarea {
    padding: 0;
    border: 0;
    margin: 0;
    /* Move textarea out of the screen to the far left, so that the cursor is not visible */
    position: absolute;
    opacity: 0;
    left: -9999em;
    top: 0;
    width: 0;
    height: 0;
    z-index: -5;
    /** Prevent wrapping so the IME appears against the textarea at the correct position */
    white-space: nowrap;
    overflow: hidden;
    resize: none;
}

.xterm .composition-view {
    /* TODO: Composition position got messed up somewhere */
    background: #000;
    color: #FFF;
    display: none;
    position: absolute;
    white-space: nowrap;
    z-index: 1;
}

.xterm .composition-view.active {
    display: block;
}

.xterm .xterm-viewport {
    /* On OS X this is required in order for the scroll bar to appear fully opaque */
    background-color: #000;
    overflow-y: scroll;
    cursor: default;
    position: absolute;
    right: 0;
    left: 0;
    top: 0;
    bottom: 0;
}

.xterm .xterm-screen {
    position: relative;
}

.xterm .xterm-screen canvas {
    position: absolute;
    left: 0;
    top: 0;
}

.xterm-char-measure-element {
    display: inline-block;
    visibility: hidden;
    position: absolute;
    top: 0;
    left: -9999em;
    line-height: normal;
}

.xterm.enable-mouse-events {
    /* When mouse events are enabled (eg. tmux), revert to the standard pointer cursor */
    cursor: default;
}

.xterm.xterm-cursor-pointer,
.xterm .xterm-cursor-pointer {
    cursor: pointer;
}

.xterm.column-select.focus {
    /* Column selection mode */
    cursor: crosshair;
}

.xterm .xterm-accessibility:not(.debug),
.xterm .xterm-message {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    right: 0;
    z-index: 10;
    color: transparent;
    pointer-events: none;
}

.xterm .xterm-accessibility-tree:not(.debug) *::selection {
  color: transparent;
}

.xterm .xterm-accessibility-tree {
  font-family: monospace;
  user-select: text;
  white-space: pre;
}

.xterm .xterm-accessibility-tree > div {
  transform-origin: left;
  width: fit-content;
}

.xterm .live-region {
    position: absolute;
    left: -9999px;
    width: 1px;
    height: 1px;
    overflow: hidden;
}

.xterm-dim {
    /* Dim should not apply to background, so the opacity of the foreground color is applied
     * explicitly in the generated class and reset to 1 here */
    opacity: 1 !important;
}

.xterm-underline-1 { text-decoration: underline; }
.xterm-underline-2 { text-decoration: double underline; }
.xterm-underline-3 { text-decoration: wavy underline; }
.xterm-underline-4 { text-decoration: dotted underline; }
.xterm-underline-5 { text-decoration: dashed underline; }

.xterm-overline {
    text-decoration: overline;
}

.xterm-overline.xterm-underline-1 { text-decoration: overline underline; }
.xterm-overline.xterm-underline-2 { text-decoration: overline double underline; }
.xterm-overline.xterm-underline-3 { text-decoration: overline wavy underline; }
.xterm-overline.xterm-underline-4 { text-decoration: overline dotted underline; }
.xterm-overline.xterm-underline-5 { text-decoration: overline dashed underline; }

.xterm-strikethrough {
    text-decoration: line-through;
}

.xterm-screen .xterm-decoration-container .xterm-decoration {
	z-index: 6;
	position: absolute;
}

.xterm-screen .xterm-decoration-container .xterm-decoration.xterm-decoration-top-layer {
	z-index: 7;
}

.xterm-decoration-overview-ruler {
    z-index: 8;
    position: absolute;
    top: 0;
    right: 0;
    pointer-events: none;
}

.xterm-decoration-top {
    z-index: 2;
    position: relative;
}



/* Derived from vs/base/browser/ui/scrollbar/media/scrollbar.css */

/* xterm.js customization: Override xterm's cursor style */
.xterm .xterm-scrollable-element > .scrollbar {
    cursor: default;
}

/* Arrows */
.xterm .xterm-scrollable-element > .scrollbar > .scra {
	cursor: pointer;
	font-size: 11px !important;
}

.xterm .xterm-scrollable-element > .visible {
	opacity: 1;

	/* Background rule added for IE9 - to allow clicks on dom node */
	background:rgba(0,0,0,0);

	transition: opacity 100ms linear;
	/* In front of peek view */
	z-index: 11;
}
.xterm .xterm-scrollable-element > .invisible {
	opacity: 0;
	pointer-events: none;
}
.xterm .xterm-scrollable-element > .invisible.fade {
	transition: opacity 800ms linear;
}

/* Scrollable Content Inset Shadow */
.xterm .xterm-scrollable-element > .shadow {
	position: absolute;
	display: none;
}
.xterm .xterm-scrollable-element > .shadow.top {
	display: block;
	top: 0;
	left: 3px;
	height: 3px;
	width: 100%;
	box-shadow: var(--vscode-scrollbar-shadow, #000) 0 6px 6px -6px inset;
}
.xterm .xterm-scrollable-element > .shadow.left {
	display: block;
	top: 3px;
	left: 0;
	height: 100%;
	width: 3px;
	box-shadow: var(--vscode-scrollbar-shadow, #000) 6px 0 6px -6px inset;
}
.xterm .xterm-scrollable-element > .shadow.top-left-corner {
	display: block;
	top: 0;
	left: 0;
	height: 3px;
	width: 3px;
}
.xterm .xterm-scrollable-element > .shadow.top.left {
	box-shadow: var(--vscode-scrollbar-shadow, #000) 6px 0 6px -6px inset;
}
`;
const own = `/*
 * Every rule is under .dt, so nothing here can reach the app around it, and
 * every colour is one of the app's own variables, so each theme just works.
 */
.dt { --dt-r: 10px; font-size: 13px; color: var(--p-text-secondary); }
.dt-page { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; background: var(--p-surface); }
.dt-grow { flex: 1; min-width: 0; }
.dt-icon { width: 14px; height: 14px; flex: none; color: var(--p-text-muted); }
.dt-wide { display: contents; }

/* tabs */
.dt-bar { display: flex; align-items: center; gap: 2px; padding: 6px 8px 0; flex: none; }
.dt-tabs { display: flex; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: none; margin-right: 4px; }
.dt-tabs::-webkit-scrollbar { display: none; }
.dt-tab {
  position: relative; display: flex; align-items: center; gap: 7px; flex: 0 1 auto; min-width: 96px; max-width: 220px; height: 30px;
  padding: 0 4px 0 9px; border: 1px solid transparent; border-radius: 8px; cursor: default; user-select: none;
  color: var(--p-text-muted); transition: background .15s, color .15s, opacity .15s; outline: none;
}
.dt-tab:hover { background: var(--p-hover); color: var(--p-text-secondary); }
.dt-tab[aria-selected="true"] { background: var(--p-selected); border-color: var(--p-line); color: var(--p-text-primary); }
.dt-tab[aria-selected="true"]::after {
  content: ""; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 2px;
  background: var(--p-accent); box-shadow: 0 0 10px var(--p-accent-line);
}
.dt-tab:focus-visible { box-shadow: 0 0 0 2px var(--p-accent-line); }
.dt-tab[data-dragged="true"] { opacity: .4; }
.dt-tab[data-ended="true"] .dt-title { opacity: .6; text-decoration: line-through; }
.dt-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dt-tab input { flex: 1; min-width: 0; width: 100px; background: transparent; border: 0; outline: 0; color: var(--p-text-primary); font-size: 12px; }
.dt-x { opacity: 0; transition: opacity .12s; }
.dt-tab:hover .dt-x, .dt-tab[aria-selected="true"] .dt-x, .dt-x:focus-within { opacity: 1; }
.dt-many { padding: 0 5px; border-radius: 6px; background: var(--p-active); font-size: 10px; line-height: 16px; }
.dt-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--p-text-faint); }
.dt-dot[data-bell="true"] { background: var(--p-accent); box-shadow: 0 0 8px var(--p-accent); animation: dt-pulse 1.4s ease-in-out infinite; }
.dt-dot[data-bad="true"] { background: var(--p-danger); }
.dt-shell { flex: none; font: 700 11px/1 "JetBrains Mono", "Cascadia Code", Consolas, monospace; letter-spacing: -1px; width: 16px; }
.dt-shell[data-big="true"] {
  width: 38px; height: 38px; display: grid; place-items: center; font-size: 15px; border-radius: 9px;
  background: color-mix(in srgb, currentColor 13%, transparent); border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
}

/* the terminals */
.dt-stage { position: relative; flex: 1; min-height: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); padding: 6px 8px 8px; }
.dt-split { display: grid; min-width: 0; min-height: 0; }
.dt-split[data-dir="row"] { grid-template: minmax(0, 1fr) / minmax(0, var(--a)) 8px minmax(0, var(--b)); }
.dt-split[data-dir="col"] { grid-template: minmax(0, var(--a)) 8px minmax(0, var(--b)) / minmax(0, 1fr); }
.dt-handle { position: relative; touch-action: none; outline: none; }
.dt-split[data-dir="row"] > .dt-handle { cursor: col-resize; }
.dt-split[data-dir="col"] > .dt-handle { cursor: row-resize; }
.dt-handle::after { content: ""; position: absolute; inset: 0; margin: auto; border-radius: 3px; background: var(--p-line-strong); transition: background .15s; }
.dt-split[data-dir="row"] > .dt-handle::after { width: 3px; height: 34px; }
.dt-split[data-dir="col"] > .dt-handle::after { height: 3px; width: 34px; }
.dt-handle:hover::after, .dt-handle:active::after, .dt-handle:focus-visible::after { background: var(--p-accent); }
.dt-pane {
  position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden;
  border-radius: var(--dt-r); border: 1px solid var(--p-line); transition: border-color .15s, box-shadow .15s;
}
.dt-split .dt-pane[data-focused="true"] { border-color: var(--p-accent-line); box-shadow: 0 0 0 1px var(--p-accent-line), 0 6px 26px -14px var(--p-accent); }
.dt-split .dt-pane[data-focused="false"] .dt-box { opacity: .72; }
.dt-box { flex: 1; min-height: 0; overflow: hidden; padding: 10px 4px 6px 12px; transition: opacity .15s; }
.dt-xterm, .dt-xterm .xterm { width: 100%; height: 100%; }
.dt-xterm .xterm-viewport { background: transparent !important; }

.dt-size {
  position: absolute; inset: 0; margin: auto; width: max-content; height: max-content; padding: 7px 14px; border-radius: 9px; pointer-events: none;
  background: var(--p-overlay); border: 1px solid var(--p-line-strong); color: var(--p-text-primary); font-variant-numeric: tabular-nums;
  box-shadow: 0 10px 30px -10px #0009; animation: dt-in .12s ease-out;
}
.dt-bell { position: absolute; inset: 0; pointer-events: none; border-radius: inherit; box-shadow: inset 0 0 0 2px var(--p-accent), inset 0 0 40px var(--p-accent-ghost); animation: dt-out .45s ease-out forwards; }
.dt-ended { display: flex; align-items: center; gap: 8px; padding: 7px 8px 7px 13px; background: var(--p-panel); border-top: 1px solid var(--p-line); font-size: 12px; }
.dt-away { align-items: center; justify-content: center; gap: 12px; color: var(--p-text-muted); }
.dt-away > svg { width: 26px; height: 26px; color: var(--p-accent); }
.dt-away > div { display: flex; gap: 8px; }

.dt-find {
  position: absolute; top: 8px; right: 14px; z-index: 5; display: flex; align-items: center; gap: 2px; padding: 4px 4px 4px 10px; max-width: calc(100% - 28px);
  background: var(--p-overlay); border: 1px solid var(--p-line-strong); border-radius: 10px; box-shadow: 0 12px 32px -12px #000a; animation: dt-drop .14s ease-out;
}
.dt-find input { width: 170px; min-width: 40px; margin: 0 6px; background: transparent; border: 0; outline: 0; color: var(--p-text-primary); font-size: 13px; }
/* The app rings every focused field; in these the bar round them says it already. */
.dt .dt-find input:focus, .dt .dt-tab input:focus { outline: none; box-shadow: none; }
.dt-count { min-width: 38px; margin-right: 4px; text-align: right; font-size: 11px; font-variant-numeric: tabular-nums; color: var(--p-text-muted); }
.dt-count[data-none="true"] { color: var(--p-danger); }

.dt-lost {
  position: absolute; top: 16px; left: 50%; transform: translateX(-50%); z-index: 6; display: flex; align-items: center; gap: 8px; padding: 6px 13px; border-radius: 99px;
  background: var(--p-overlay); border: 1px solid var(--p-line-strong); font-size: 12px; box-shadow: 0 10px 30px -12px #000a;
}
.dt-lost i { width: 7px; height: 7px; border-radius: 50%; background: var(--p-warn); animation: dt-pulse 1.2s ease-in-out infinite; }

/* nothing open */
.dt-launch { grid-area: 1 / 1; place-self: center; display: flex; flex-direction: column; align-items: center; gap: 5px; width: min(560px, 100%); padding: 20px 8px; max-height: 100%; overflow-y: auto; }
.dt-launch h2 { margin-top: 14px; font-size: 17px; font-weight: 600; color: var(--p-text-primary); }
.dt-launch p { max-width: 100%; overflow-wrap: anywhere; text-align: center; font: 12px "JetBrains Mono", "Cascadia Code", Consolas, monospace; color: var(--p-text-muted); }
.dt-mark {
  display: flex; align-items: center; justify-content: center; gap: 7px; width: 84px; height: 62px; border-radius: 15px;
  background: var(--p-inset); border: 1px solid var(--p-line-strong); box-shadow: 0 0 60px -12px var(--p-accent-line), inset 0 1px 0 var(--p-line);
}
.dt-mark b { font-size: 25px; line-height: 1; color: var(--p-accent); }
.dt-mark i { width: 12px; height: 23px; border-radius: 2px; background: var(--p-text-primary); animation: dt-blink 1.1s steps(1) infinite; }
.dt-shells { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; width: 100%; margin-top: 20px; }
/* Doubled to outrank the kit button's own height and centring. */
.dt .dt-card.dt-card { display: flex; justify-content: flex-start; align-items: center; gap: 12px; height: auto; padding: 9px 13px 9px 9px; border-radius: 12px; text-align: left; transition: transform .12s, border-color .12s; }
.dt .dt-card.dt-card:hover { transform: translateY(-1px); border-color: var(--p-accent-line); }
.dt .dt-card.dt-card > span:nth-child(2) { flex: 1; }
.dt-card kbd { padding: 1px 6px; border-radius: 5px; border: 1px solid var(--p-line-strong); font-size: 10px; color: var(--p-text-muted); }

/* menus and dialogs live on <body> */
.dt-menu {
  position: fixed; z-index: 1000; min-width: 210px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; padding: 5px;
  background: var(--p-overlay); border: 1px solid var(--p-line-strong); border-radius: 11px; box-shadow: 0 18px 50px -14px #000b; animation: dt-in .1s ease-out;
}
.dt-menu hr { margin: 5px 4px; border: 0; border-top: 1px solid var(--p-line); }
.dt-menu p { padding: 5px 8px 4px; font-size: 11px; color: var(--p-text-faint); }
.dt-menu svg { width: 15px; height: 15px; flex: none; }
.dt-menu button:focus-visible { outline: none; background: var(--p-active); color: var(--p-text-primary); }
.dt-preview { max-height: 240px; overflow: auto; padding: 10px 12px; border-radius: 8px; background: var(--p-inset); border: 1px solid var(--p-line); font: 12px/1.5 "JetBrains Mono", "Cascadia Code", Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--p-text-primary); }
.dt-settings { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 14px 16px; }
.dt-sample { grid-column: 1 / -1; padding: 13px 15px; border-radius: 10px; border: 1px solid var(--p-line); font-family: "JetBrains Mono", "Cascadia Code", Consolas, monospace; line-height: 1.55; }
.dt-toggles { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 9px; align-items: flex-start; }

/* touch */
.dt-keys { display: none; }
@media (pointer: coarse) {
  .dt-keys { display: flex; gap: 3px; flex: none; overflow-x: auto; padding: 5px 6px; background: var(--p-panel); border-top: 1px solid var(--p-line); scrollbar-width: none; }
  .dt-keys > * { flex: none; min-width: 38px; min-height: 34px; }
  .dt-x { opacity: 1; }
}
@media (max-width: 640px) {
  .dt-wide { display: none; }
  .dt-bar { padding: 5px 5px 0; }
  .dt-stage { padding: 5px; }
  .dt-box { padding: 7px 2px 4px 7px; }
}

@keyframes dt-in { from { opacity: 0; scale: .97; } }
@keyframes dt-drop { from { opacity: 0; translate: 0 -8px; } }
@keyframes dt-out { to { opacity: 0; } }
@keyframes dt-pulse { 50% { opacity: .35; } }
@keyframes dt-blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .dt *, .dt { animation-duration: .01ms !important; transition: none !important; } }
`;
function addStyles() {
  const style = document.createElement("style");
  style.dataset.plugin = "terminal";
  style.textContent = `${xterm}
${own}`;
  document.head.append(style);
}
function counter(host) {
  const store = createStore({});
  let asking = false;
  let again = false;
  const load = async () => {
    if (asking) return void (again = true);
    asking = true;
    try {
      const res = await host.api.fetch("sessions");
      if (res.ok) store.set(await res.json());
    } catch {
    }
    asking = false;
    if (again) {
      again = false;
      void load();
    }
  };
  host.events.onPlugin(() => void load());
  host.events.on("hello", () => void load());
  return function useCount(project) {
    const sessions = useStore(store, (s15) => s15.sessions);
    useEffect(() => {
      if (!store.get().sessions) void load();
    }, []);
    return sessions == null ? void 0 : sessions.filter((s15) => s15.projectId === project && s15.status === "running").length;
  };
}
const client = defineClientPlugin({
  activate(host) {
    var _a2;
    if (!host.slots.page) {
      host.toast("Terminal needs a newer Dispatch", { kind: "warn", detail: "Update Dispatch to get its page in the sidebar." });
      return;
    }
    addStyles();
    const env = buildEnv({
      api: { fetch: (path, init) => host.api.fetch(path, init) },
      ui: host.ui,
      popouts: new Popouts("/plugins/terminal/window.html"),
      toast: (message, kind) => host.toast(message, { kind })
    });
    const layouts = createLayouts(`dispatch-terminal:layout:${((_a2 = host.instance) == null ? void 0 : _a2.id) ?? "local"}`);
    const palette = () => leavePalette(Object.fromEntries(PALETTE.map((name) => [name, cssVar(name)])));
    palette();
    new MutationObserver(() => {
      palette();
      env.restyle();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const useCount = counter(host);
    host.slots.page({
      id: "terminal",
      label: "Terminal",
      icon: SquareTerminal,
      description: "shells on this machine, in tabs and splits",
      keywords: "shell console command line powershell bash zsh cmd wsl pty",
      useCount: (project) => useCount(project.id),
      render: (project) => /* @__PURE__ */ jsx(EnvContext.Provider, { value: env, children: /* @__PURE__ */ jsx(TerminalPage, { project, store: layouts(project.id), ui: host.ui }) })
    });
  }
});
export {
  client as default
};
