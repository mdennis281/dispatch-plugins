import { randomUUID, createHash } from "node:crypto";
import { statSync, mkdirSync, writeFileSync, cpSync, rmSync, renameSync, chmodSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { homedir, release as release$1 } from "node:os";
import { createRequire } from "node:module";
import { join, basename, delimiter } from "node:path";
import { execFile } from "node:child_process";
function definePlugin(mod) {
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
const MAX_COLS = 1e3;
const MAX_ROWS = 500;
const DROP = [
  /^(dispatch|cm)_/i,
  /^claudecode$/i,
  /^claude_code_/i,
  /^npm_/i,
  /^pnpm_(package_name|script_src_dir)$/i,
  /^node_(options|env|channel_fd|unique_id)$/i,
  /^init_cwd$/i,
  /^tsx_/i,
  /^electron_/i,
  // The size and kind of some other terminal.
  /^(lines|columns|term|colorterm|term_program|term_program_version|wt_session|wt_profile_id|tmux|tmux_pane|vte_version)$/i
];
function terminalEnv(parent, version, platform = process.platform) {
  const env = {};
  for (const [key, value] of Object.entries(parent)) {
    if (value !== void 0 && !DROP.some((re2) => re2.test(key))) env[key] = value;
  }
  env.TERM = "xterm-256color";
  env.COLORTERM = "truecolor";
  env.TERM_PROGRAM = "Dispatch";
  env.TERM_PROGRAM_VERSION = version;
  if (platform !== "win32" && !env.LC_ALL && !env.LC_CTYPE && !env.LANG) {
    env.LANG = platform === "darwin" ? "en_US.UTF-8" : "C.UTF-8";
  }
  return env;
}
const BACKLOG = 1024 * 1024;
const GATHER_MS = 5;
const ACTIVITY_MS = 1e3;
const STREAM_MS = 5 * 60 * 1e3;
class View {
  constructor(sink, find) {
    this.sink = sink;
    this.find = find;
    sink.onDrain(() => {
      for (const id of this.cursors.keys()) this.pump(id);
    });
  }
  id = randomUUID();
  /** Per attached session, how far it has been sent. -1: it needs a snapshot. */
  cursors = /* @__PURE__ */ new Map();
  snapping = /* @__PURE__ */ new Set();
  told = /* @__PURE__ */ new Map();
  rang = /* @__PURE__ */ new Map();
  closed = false;
  send(frame) {
    if (!this.closed) this.sink.write(`${JSON.stringify(frame)}
`);
  }
  attach({ s, from }) {
    const session = this.find(s);
    const info = session?.info;
    const fits = from && session && info && from.cols === info.cols && from.rows === info.rows && from.n >= session.clearedAt;
    this.cursors.set(s, fits ? from.n : -1);
    this.pump(s);
  }
  detach(s) {
    this.cursors.delete(s);
    this.rang.delete(s);
  }
  get behind() {
    return this.sink.writableLength > BACKLOG;
  }
  pump(s) {
    const session = this.find(s);
    const cursor = this.cursors.get(s);
    if (this.closed || !session || cursor === void 0 || this.snapping.has(s) || this.behind) return;
    const data = session.log.since(cursor);
    if (data === void 0) return void this.snapshot(session);
    if (!data) return;
    this.cursors.set(s, session.log.end);
    this.send({ t: "o", s, d: data, n: session.log.end });
  }
  async snapshot(session) {
    const s = session.info.id;
    this.snapping.add(s);
    const { data, offset, cols, rows } = await session.snapshot();
    this.snapping.delete(s);
    if (!this.cursors.has(s)) return;
    if (offset < session.clearedAt) {
      this.cursors.set(s, -1);
      return this.pump(s);
    }
    this.cursors.set(s, offset);
    this.send({ t: "snap", s, cols, rows, d: data, n: offset });
    if (cols !== session.info.cols || rows !== session.info.rows) this.resized(session);
    this.pump(s);
  }
  resized(session) {
    const { id: s, cols, rows } = session.info;
    if (!this.cursors.has(s) || this.snapping.has(s)) return;
    this.pump(s);
    if (this.behind) this.cursors.set(s, -1);
    else this.send({ t: "size", s, cols, rows });
  }
  /** Forces the next output to come as a whole screen. */
  invalidate(s) {
    if (this.cursors.has(s)) this.attach({ s });
  }
  output(session) {
    const { id: s } = session.info;
    if (this.cursors.has(s)) return this.pump(s);
    const now = Date.now();
    if (now - (this.told.get(s) ?? 0) < ACTIVITY_MS) return;
    this.told.set(s, now);
    this.send({ t: "act", s });
  }
  bell(s) {
    const shown = this.cursors.has(s);
    if (shown && this.behind) return;
    const now = Date.now();
    if (now - (this.rang.get(s) ?? 0) < ACTIVITY_MS) return;
    this.rang.set(s, now);
    this.send(shown ? { t: "bell", s } : { t: "act", s, bell: true });
  }
  copy(s, base64) {
    if (this.cursors.has(s) && !this.behind) this.send({ t: "copy", s, d: base64 });
  }
  gone(s) {
    this.cursors.delete(s);
    this.told.delete(s);
    this.rang.delete(s);
    this.send({ t: "gone", s });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.sink.end();
  }
}
class Hub {
  constructor(opts) {
    this.opts = opts;
  }
  sessions = /* @__PURE__ */ new Map();
  views = /* @__PURE__ */ new Map();
  gathering = /* @__PURE__ */ new Map();
  flushedAt = /* @__PURE__ */ new Map();
  counted = /* @__PURE__ */ new Map();
  colors;
  get size() {
    return this.sessions.size;
  }
  find = (id) => this.sessions.get(id);
  list() {
    return [...this.sessions.values()].map((s) => s.info);
  }
  add(session) {
    this.sessions.set(session.info.id, session);
    this.info(session);
  }
  /** Resolves once the view has its first frame. Call the returned function when the page has gone. */
  async open(sink, attach) {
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
  view(id) {
    return this.views.get(id)?.view;
  }
  each(fn) {
    for (const { view } of this.views.values()) fn(view);
  }
  async prefsChanged() {
    const host = await this.opts.host();
    this.each((v2) => v2.send({ t: "prefs", prefs: this.opts.prefs(), host }));
  }
  output(session) {
    const { id } = session.info;
    if (this.gathering.has(id)) return;
    const wait = Math.max(0, (this.flushedAt.get(id) ?? 0) + GATHER_MS - Date.now());
    this.gathering.set(
      id,
      setTimeout(() => {
        this.gathering.delete(id);
        this.flushedAt.set(id, Date.now());
        this.each((v2) => v2.output(session));
      }, wait)
    );
  }
  resized(session) {
    this.each((v2) => v2.resized(session));
  }
  info(session) {
    const { id, status } = session.info;
    if (!this.sessions.has(id)) return;
    this.each((v2) => v2.send({ t: "info", session: session.info }));
    if (this.counted.get(id) === status) return;
    this.counted.set(id, status);
    this.opts.changed();
  }
  bell(session) {
    this.each((v2) => v2.bell(session.info.id));
  }
  copy(session, base64) {
    this.each((v2) => v2.copy(session.info.id, base64));
  }
  gone(session) {
    const { id } = session.info;
    clearTimeout(this.gathering.get(id));
    this.gathering.delete(id);
    this.flushedAt.delete(id);
    this.counted.delete(id);
    if (!this.sessions.delete(id)) return;
    this.each((v2) => v2.gone(id));
    this.opts.changed();
  }
  clear(session) {
    session.clear();
    this.each((v2) => v2.invalidate(session.info.id));
  }
  dispose() {
    for (const s of [...this.sessions.values()]) s.close();
    for (const { stop } of [...this.views.values()]) stop();
  }
}
function filesIn(dir, prefix = "") {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? filesIn(dir, `${prefix}${e.name}/`) : [`${prefix}${e.name}`]).sort();
}
function hashOf(dir) {
  const hash = createHash("sha256");
  for (const file of filesIn(dir)) hash.update(file).update("\0").update(readFileSync(join(dir, file)));
  return hash.digest("hex").slice(0, 16);
}
function cacheRoot(env = process.env, platform = process.platform) {
  if (platform === "win32") return join(env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "dispatch-terminal");
  if (platform === "darwin") return join(homedir(), "Library", "Caches", "dispatch-terminal");
  return join(env.XDG_CACHE_HOME || join(homedir(), ".cache"), "dispatch-terminal");
}
function materialize(source, root) {
  const want = hashOf(source);
  const dest = join(root, want);
  const good = () => {
    try {
      return hashOf(dest) === want;
    } catch {
      return false;
    }
  };
  mkdirSync(root, { recursive: true, mode: 448 });
  writeFileSync(join(root, `${want}.${process.pid}${IN_USE}`), "");
  if (!good()) {
    const part = join(root, `${want}.${randomUUID()}`);
    try {
      cpSync(source, part, { recursive: true });
      rmSync(dest, { recursive: true, force: true });
      renameSync(part, dest);
    } catch (err) {
      if (!good()) throw err;
    } finally {
      rmSync(part, { recursive: true, force: true });
    }
  }
  for (const file of filesIn(dest)) {
    if (file.endsWith("spawn-helper")) chmodSync(join(dest, file), 493);
  }
  sweep(root, want);
  return dest;
}
const IN_USE = ".in-use";
function runs(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}
function sweep(root, keep) {
  const names = readdirSync(root);
  const used = /* @__PURE__ */ new Set([keep]);
  for (const name of names) {
    if (!name.endsWith(IN_USE)) continue;
    const [copy, pid] = name.split(".");
    if (runs(Number(pid))) used.add(copy);
    else rmSync(join(root, name), { force: true });
  }
  for (const name of names) {
    if (used.has(name) || name.endsWith(IN_USE)) continue;
    const path = join(root, name);
    try {
      if (Date.now() - statSync(path).mtimeMs > 24 * 60 * 60 * 1e3) rmSync(path, { recursive: true, force: true });
    } catch {
    }
  }
}
function release(pty, killed) {
  if (process.platform !== "win32") return;
  const agent = pty._agent;
  if (!killed) {
    if (agent) agent._innerPid = 0;
    try {
      pty.kill();
    } catch {
    }
  }
  agent?.inSocket.destroy();
}
function loadPty(pluginDir, root = cacheRoot()) {
  const platform = `${process.platform}-${process.arch}`;
  const source = join(pluginDir, "native", platform);
  try {
    statSync(source);
  } catch {
    throw new Error(`Terminal has no build for ${platform}.`);
  }
  const dir = materialize(source, root);
  return createRequire(join(dir, "package.json"))(join(dir, "lib", "index.js"));
}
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
var m = 0, p = 0, g = 0, b = 0;
var I$1;
((r5) => {
  function u(t, a, s, i) {
    return i !== void 0 ? `#${B$1(t)}${B$1(a)}${B$1(s)}${B$1(i)}` : `#${B$1(t)}${B$1(a)}${B$1(s)}`;
  }
  r5.toCss = u;
  function o(t, a, s, i = 255) {
    return (t << 24 | a << 16 | s << 8 | i) >>> 0;
  }
  r5.toRgba = o;
  function e(t, a, s, i) {
    return { css: r5.toCss(t, a, s, i), rgba: r5.toRgba(t, a, s, i) };
  }
  r5.toColor = e;
})(I$1 ||= {});
var $$1;
((i) => {
  function u(n10, l) {
    if (b = (l.rgba & 255) / 255, b === 1) return { css: l.css, rgba: l.rgba };
    let f = l.rgba >> 24 & 255, d = l.rgba >> 16 & 255, c = l.rgba >> 8 & 255, C3 = n10.rgba >> 24 & 255, h = n10.rgba >> 16 & 255, x = n10.rgba >> 8 & 255;
    m = C3 + Math.round((f - C3) * b), p = h + Math.round((d - h) * b), g = x + Math.round((c - x) * b);
    let R = I$1.toCss(m, p, g), L = I$1.toRgba(m, p, g);
    return { css: R, rgba: L };
  }
  i.blend = u;
  function o(n10) {
    return (n10.rgba & 255) === 255;
  }
  i.isOpaque = o;
  function e(n10, l, f) {
    let d = y.ensureContrastRatio(n10.rgba, l.rgba, f);
    if (d) return I$1.toColor(d >> 24 & 255, d >> 16 & 255, d >> 8 & 255);
  }
  i.ensureContrastRatio = e;
  function r5(n10) {
    let l = (n10.rgba | 255) >>> 0;
    return [m, p, g] = y.toChannels(l), { css: I$1.toCss(m, p, g), rgba: l };
  }
  i.opaque = r5;
  function t(n10, l) {
    return b = Math.round(l * 255), [m, p, g] = y.toChannels(n10.rgba), { css: I$1.toCss(m, p, g, b), rgba: I$1.toRgba(m, p, g, b) };
  }
  i.opacity = t;
  function a(n10, l) {
    return b = n10.rgba & 255, t(n10, b * l / 255);
  }
  i.multiplyOpacity = a;
  function s(n10) {
    return [n10.rgba >> 24 & 255, n10.rgba >> 16 & 255, n10.rgba >> 8 & 255];
  }
  i.toColorRGB = s;
})($$1 ||= {});
var _$1;
((r5) => {
  let u, o;
  try {
    let t = document.createElement("canvas");
    t.width = 1, t.height = 1;
    let a = t.getContext("2d", { willReadFrequently: true });
    a && (u = a, u.globalCompositeOperation = "copy", o = u.createLinearGradient(0, 0, 1, 1));
  } catch {
  }
  function e(t) {
    if (t.match(/#[\da-f]{3,8}/i)) switch (t.length) {
      case 4:
        return m = parseInt(t.slice(1, 2).repeat(2), 16), p = parseInt(t.slice(2, 3).repeat(2), 16), g = parseInt(t.slice(3, 4).repeat(2), 16), I$1.toColor(m, p, g);
      case 5:
        return m = parseInt(t.slice(1, 2).repeat(2), 16), p = parseInt(t.slice(2, 3).repeat(2), 16), g = parseInt(t.slice(3, 4).repeat(2), 16), b = parseInt(t.slice(4, 5).repeat(2), 16), I$1.toColor(m, p, g, b);
      case 7:
        return { css: t, rgba: (parseInt(t.slice(1), 16) << 8 | 255) >>> 0 };
      case 9:
        return { css: t, rgba: parseInt(t.slice(1), 16) >>> 0 };
    }
    let a = t.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*(0|1|\d?\.(\d+))\s*)?\)/);
    if (a) return m = parseInt(a[1]), p = parseInt(a[2]), g = parseInt(a[3]), b = Math.round((a[5] === void 0 ? 1 : parseFloat(a[5])) * 255), I$1.toColor(m, p, g, b);
    if (!u || !o) throw new Error("css.toColor: Unsupported css format");
    if (u.fillStyle = o, u.fillStyle = t, typeof u.fillStyle != "string") throw new Error("css.toColor: Unsupported css format");
    if (u.fillRect(0, 0, 1, 1), [m, p, g, b] = u.getImageData(0, 0, 1, 1).data, b !== 255) throw new Error("css.toColor: Unsupported css format");
    return { rgba: I$1.toRgba(m, p, g, b), css: t };
  }
  r5.toColor = e;
})(_$1 ||= {});
var v;
((e) => {
  function u(r5) {
    return o(r5 >> 16 & 255, r5 >> 8 & 255, r5 & 255);
  }
  e.relativeLuminance = u;
  function o(r5, t, a) {
    let s = r5 / 255, i = t / 255, n10 = a / 255, l = s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4), f = i <= 0.03928 ? i / 12.92 : Math.pow((i + 0.055) / 1.055, 2.4), d = n10 <= 0.03928 ? n10 / 12.92 : Math.pow((n10 + 0.055) / 1.055, 2.4);
    return l * 0.2126 + f * 0.7152 + d * 0.0722;
  }
  e.relativeLuminance2 = o;
})(v ||= {});
var y;
((a) => {
  function u(s, i) {
    if (b = (i & 255) / 255, b === 1) return i;
    let n10 = i >> 24 & 255, l = i >> 16 & 255, f = i >> 8 & 255, d = s >> 24 & 255, c = s >> 16 & 255, C3 = s >> 8 & 255;
    return m = d + Math.round((n10 - d) * b), p = c + Math.round((l - c) * b), g = C3 + Math.round((f - C3) * b), I$1.toRgba(m, p, g);
  }
  a.blend = u;
  function o(s, i, n10) {
    let l = v.relativeLuminance(s >> 8), f = v.relativeLuminance(i >> 8);
    if (F$1(l, f) < n10) {
      if (f < l) {
        let h = e(s, i, n10), x = F$1(l, v.relativeLuminance(h >> 8));
        if (x < n10) {
          let R = r5(s, i, n10), L = F$1(l, v.relativeLuminance(R >> 8));
          return x > L ? h : R;
        }
        return h;
      }
      let c = r5(s, i, n10), C3 = F$1(l, v.relativeLuminance(c >> 8));
      if (C3 < n10) {
        let h = e(s, i, n10), x = F$1(l, v.relativeLuminance(h >> 8));
        return C3 > x ? c : h;
      }
      return c;
    }
  }
  a.ensureContrastRatio = o;
  function e(s, i, n10) {
    let l = s >> 24 & 255, f = s >> 16 & 255, d = s >> 8 & 255, c = i >> 24 & 255, C3 = i >> 16 & 255, h = i >> 8 & 255, x = F$1(v.relativeLuminance2(c, C3, h), v.relativeLuminance2(l, f, d));
    for (; x < n10 && (c > 0 || C3 > 0 || h > 0); ) c -= Math.max(0, Math.ceil(c * 0.1)), C3 -= Math.max(0, Math.ceil(C3 * 0.1)), h -= Math.max(0, Math.ceil(h * 0.1)), x = F$1(v.relativeLuminance2(c, C3, h), v.relativeLuminance2(l, f, d));
    return (c << 24 | C3 << 16 | h << 8 | 255) >>> 0;
  }
  a.reduceLuminance = e;
  function r5(s, i, n10) {
    let l = s >> 24 & 255, f = s >> 16 & 255, d = s >> 8 & 255, c = i >> 24 & 255, C3 = i >> 16 & 255, h = i >> 8 & 255, x = F$1(v.relativeLuminance2(c, C3, h), v.relativeLuminance2(l, f, d));
    for (; x < n10 && (c < 255 || C3 < 255 || h < 255); ) c = Math.min(255, c + Math.ceil((255 - c) * 0.1)), C3 = Math.min(255, C3 + Math.ceil((255 - C3) * 0.1)), h = Math.min(255, h + Math.ceil((255 - h) * 0.1)), x = F$1(v.relativeLuminance2(c, C3, h), v.relativeLuminance2(l, f, d));
    return (c << 24 | C3 << 16 | h << 8 | 255) >>> 0;
  }
  a.increaseLuminance = r5;
  function t(s) {
    return [s >> 24 & 255, s >> 16 & 255, s >> 8 & 255, s & 255];
  }
  a.toChannels = t;
})(y ||= {});
function B$1(u) {
  let o = u.toString(16);
  return o.length < 2 ? "0" + o : o;
}
function F$1(u, o) {
  return u < o ? (o + 0.05) / (u + 0.05) : (u + 0.05) / (o + 0.05);
}
var E = Object.freeze((() => {
  let u = [_$1.toColor("#2e3436"), _$1.toColor("#cc0000"), _$1.toColor("#4e9a06"), _$1.toColor("#c4a000"), _$1.toColor("#3465a4"), _$1.toColor("#75507b"), _$1.toColor("#06989a"), _$1.toColor("#d3d7cf"), _$1.toColor("#555753"), _$1.toColor("#ef2929"), _$1.toColor("#8ae234"), _$1.toColor("#fce94f"), _$1.toColor("#729fcf"), _$1.toColor("#ad7fa8"), _$1.toColor("#34e2e2"), _$1.toColor("#eeeeec")], o = [0, 95, 135, 175, 215, 255];
  for (let e = 0; e < 216; e++) {
    let r5 = o[e / 36 % 6 | 0], t = o[e / 6 % 6 | 0], a = o[e % 6];
    u.push({ css: I$1.toCss(r5, t, a), rgba: I$1.toRgba(r5, t, a) });
  }
  for (let e = 0; e < 24; e++) {
    let r5 = 8 + e * 10;
    u.push({ css: I$1.toCss(r5, r5, r5), rgba: I$1.toRgba(r5, r5, r5) });
  }
  return u;
})());
function A$2(u, o, e) {
  return Math.max(o, Math.min(u, e));
}
function O(u) {
  switch (u) {
    case "&":
      return "&amp;";
    case "<":
      return "&lt;";
  }
  return u;
}
var S$1 = class S {
  constructor(o) {
    this._buffer = o;
  }
  serialize(o, e) {
    let r5 = this._buffer.getNullCell(), t = this._buffer.getNullCell(), a = r5, s = o.start.y, i = o.end.y, n10 = o.start.x, l = o.end.x;
    this._beforeSerialize(i - s, s, i);
    for (let f = s; f <= i; f++) {
      let d = this._buffer.getLine(f);
      if (d) {
        let c = f === o.start.y ? n10 : 0, C3 = f === o.end.y ? l : d.length;
        for (let h = c; h < C3; h++) {
          let x = d.getCell(h, a === r5 ? t : r5);
          if (!x) {
            console.warn(`Can't get cell at row=${f}, col=${h}`);
            continue;
          }
          this._nextCell(x, a, f, h), a = x;
        }
      }
      this._rowEnd(f, f === i);
    }
    return this._afterSerialize(), this._serializeString(e);
  }
  _nextCell(o, e, r5, t) {
  }
  _rowEnd(o, e) {
  }
  _beforeSerialize(o, e, r5) {
  }
  _afterSerialize() {
  }
  _serializeString(o) {
    return "";
  }
};
function T(u, o) {
  return u.getFgColorMode() === o.getFgColorMode() && u.getFgColor() === o.getFgColor();
}
function w$1(u, o) {
  return u.getBgColorMode() === o.getBgColorMode() && u.getBgColor() === o.getBgColor();
}
function z$1(u, o) {
  return u.isInverse() === o.isInverse() && u.isBold() === o.isBold() && u.isUnderline() === o.isUnderline() && u.isOverline() === o.isOverline() && u.isBlink() === o.isBlink() && u.isInvisible() === o.isInvisible() && u.isItalic() === o.isItalic() && u.isDim() === o.isDim() && u.isStrikethrough() === o.isStrikethrough();
}
var k$1 = class k extends S$1 {
  constructor(e, r5) {
    super(e);
    this._terminal = r5;
    this._rowIndex = 0;
    this._allRows = new Array();
    this._allRowSeparators = new Array();
    this._currentRow = "";
    this._nullCellCount = 0;
    this._cursorStyle = this._buffer.getNullCell();
    this._cursorStyleRow = 0;
    this._cursorStyleCol = 0;
    this._backgroundCell = this._buffer.getNullCell();
    this._firstRow = 0;
    this._lastCursorRow = 0;
    this._lastCursorCol = 0;
    this._lastContentCursorRow = 0;
    this._lastContentCursorCol = 0;
    this._thisRowLastChar = this._buffer.getNullCell();
    this._thisRowLastSecondChar = this._buffer.getNullCell();
    this._nextRowFirstChar = this._buffer.getNullCell();
  }
  _beforeSerialize(e, r5, t) {
    this._allRows = new Array(e), this._lastContentCursorRow = r5, this._lastCursorRow = r5, this._firstRow = r5;
  }
  _rowEnd(e, r5) {
    this._nullCellCount > 0 && !w$1(this._cursorStyle, this._backgroundCell) && (this._currentRow += `\x1B[${this._nullCellCount}X`);
    let t = "";
    if (!r5) {
      e - this._firstRow >= this._terminal.rows && this._buffer.getLine(this._cursorStyleRow)?.getCell(this._cursorStyleCol, this._backgroundCell);
      let a = this._buffer.getLine(e), s = this._buffer.getLine(e + 1);
      if (!s.isWrapped) t = `\r
`, this._lastCursorRow = e + 1, this._lastCursorCol = 0;
      else {
        t = "";
        let i = a.getCell(a.length - 1, this._thisRowLastChar), n10 = a.getCell(a.length - 2, this._thisRowLastSecondChar), l = s.getCell(0, this._nextRowFirstChar), f = l.getWidth() > 1, d = false;
        (l.getChars() && f ? this._nullCellCount <= 1 : this._nullCellCount <= 0) && ((i.getChars() || i.getWidth() === 0) && w$1(i, l) && (d = true), f && (n10.getChars() || n10.getWidth() === 0) && w$1(i, l) && w$1(n10, l) && (d = true)), d || (t = "-".repeat(this._nullCellCount + 1), t += "\x1B[1D\x1B[1X", this._nullCellCount > 0 && (t += "\x1B[A", t += `\x1B[${a.length - this._nullCellCount}C`, t += `\x1B[${this._nullCellCount}X`, t += `\x1B[${a.length - this._nullCellCount}D`, t += "\x1B[B"), this._lastContentCursorRow = e + 1, this._lastContentCursorCol = 0, this._lastCursorRow = e + 1, this._lastCursorCol = 0);
      }
    }
    this._allRows[this._rowIndex] = this._currentRow, this._allRowSeparators[this._rowIndex++] = t, this._currentRow = "", this._nullCellCount = 0;
  }
  _diffStyle(e, r5) {
    let t = [], a = !T(e, r5), s = !w$1(e, r5), i = !z$1(e, r5);
    if (a || s || i) if (e.isAttributeDefault()) r5.isAttributeDefault() || t.push(0);
    else {
      if (a) {
        let n10 = e.getFgColor();
        e.isFgRGB() ? t.push(38, 2, n10 >>> 16 & 255, n10 >>> 8 & 255, n10 & 255) : e.isFgPalette() ? n10 >= 16 ? t.push(38, 5, n10) : t.push(n10 & 8 ? 90 + (n10 & 7) : 30 + (n10 & 7)) : t.push(39);
      }
      if (s) {
        let n10 = e.getBgColor();
        e.isBgRGB() ? t.push(48, 2, n10 >>> 16 & 255, n10 >>> 8 & 255, n10 & 255) : e.isBgPalette() ? n10 >= 16 ? t.push(48, 5, n10) : t.push(n10 & 8 ? 100 + (n10 & 7) : 40 + (n10 & 7)) : t.push(49);
      }
      i && (e.isInverse() !== r5.isInverse() && t.push(e.isInverse() ? 7 : 27), e.isBold() !== r5.isBold() && t.push(e.isBold() ? 1 : 22), e.isUnderline() !== r5.isUnderline() && t.push(e.isUnderline() ? 4 : 24), e.isOverline() !== r5.isOverline() && t.push(e.isOverline() ? 53 : 55), e.isBlink() !== r5.isBlink() && t.push(e.isBlink() ? 5 : 25), e.isInvisible() !== r5.isInvisible() && t.push(e.isInvisible() ? 8 : 28), e.isItalic() !== r5.isItalic() && t.push(e.isItalic() ? 3 : 23), e.isDim() !== r5.isDim() && t.push(e.isDim() ? 2 : 22), e.isStrikethrough() !== r5.isStrikethrough() && t.push(e.isStrikethrough() ? 9 : 29));
    }
    return t;
  }
  _nextCell(e, r5, t, a) {
    if (e.getWidth() === 0) return;
    let i = e.getChars() === "", n10 = this._diffStyle(e, this._cursorStyle);
    if (i ? !w$1(this._cursorStyle, e) : n10.length > 0) {
      this._nullCellCount > 0 && (w$1(this._cursorStyle, this._backgroundCell) || (this._currentRow += `\x1B[${this._nullCellCount}X`), this._currentRow += `\x1B[${this._nullCellCount}C`, this._nullCellCount = 0), this._lastContentCursorRow = this._lastCursorRow = t, this._lastContentCursorCol = this._lastCursorCol = a, this._currentRow += `\x1B[${n10.join(";")}m`;
      let f = this._buffer.getLine(t);
      f !== void 0 && (f.getCell(a, this._cursorStyle), this._cursorStyleRow = t, this._cursorStyleCol = a);
    }
    i ? this._nullCellCount += e.getWidth() : (this._nullCellCount > 0 && (w$1(this._cursorStyle, this._backgroundCell) ? this._currentRow += `\x1B[${this._nullCellCount}C` : (this._currentRow += `\x1B[${this._nullCellCount}X`, this._currentRow += `\x1B[${this._nullCellCount}C`), this._nullCellCount = 0), this._currentRow += e.getChars(), this._lastContentCursorRow = this._lastCursorRow = t, this._lastContentCursorCol = this._lastCursorCol = a + e.getWidth());
  }
  _serializeString(e) {
    let r5 = this._allRows.length;
    this._buffer.length - this._firstRow <= this._terminal.rows && (r5 = this._lastContentCursorRow + 1 - this._firstRow, this._lastCursorCol = this._lastContentCursorCol, this._lastCursorRow = this._lastContentCursorRow);
    let t = "";
    for (let i = 0; i < r5; i++) t += this._allRows[i], i + 1 < r5 && (t += this._allRowSeparators[i]);
    if (!e) {
      let i = this._buffer.baseY + this._buffer.cursorY, n10 = this._buffer.cursorX, l = i !== this._lastCursorRow || n10 !== this._lastCursorCol, f = (c) => {
        c > 0 ? t += `\x1B[${c}C` : c < 0 && (t += `\x1B[${-c}D`);
      };
      l && (((c) => {
        c > 0 ? t += `\x1B[${c}B` : c < 0 && (t += `\x1B[${-c}A`);
      })(i - this._lastCursorRow), f(n10 - this._lastCursorCol));
    }
    let a = this._terminal._core._inputHandler._curAttrData, s = this._diffStyle(a, this._cursorStyle);
    return s.length > 0 && (t += `\x1B[${s.join(";")}m`), t;
  }
}, D = class {
  activate(o) {
    this._terminal = o;
  }
  _serializeBufferByScrollback(o, e, r5) {
    let t = e.length, a = r5 === void 0 ? t : A$2(r5 + o.rows, 0, t);
    return this._serializeBufferByRange(o, e, { start: t - a, end: t - 1 }, false);
  }
  _serializeBufferByRange(o, e, r5, t) {
    return new k$1(e, o).serialize({ start: { x: 0, y: typeof r5.start == "number" ? r5.start : r5.start.line }, end: { x: o.cols, y: typeof r5.end == "number" ? r5.end : r5.end.line } }, t);
  }
  _serializeBufferAsHTML(o, e) {
    let r5 = o.buffer.active, t = new M$2(r5, o, e), a = e.onlySelection ?? false, s = e.range;
    if (s) return t.serialize({ start: { x: s.startCol, y: (typeof s.startLine == "number", s.startLine) }, end: { x: o.cols, y: (typeof s.endLine == "number", s.endLine) } });
    if (!a) {
      let n10 = r5.length, l = e.scrollback, f = l === void 0 ? n10 : A$2(l + o.rows, 0, n10);
      return t.serialize({ start: { x: 0, y: n10 - f }, end: { x: o.cols, y: n10 - 1 } });
    }
    let i = this._terminal?.getSelectionPosition();
    return i !== void 0 ? t.serialize({ start: { x: i.start.x, y: i.start.y }, end: { x: i.end.x, y: i.end.y } }) : "";
  }
  _serializeModes(o) {
    let e = "", r5 = o.modes;
    if (r5.applicationCursorKeysMode && (e += "\x1B[?1h"), r5.applicationKeypadMode && (e += "\x1B[?66h"), r5.bracketedPasteMode && (e += "\x1B[?2004h"), r5.insertMode && (e += "\x1B[4h"), r5.originMode && (e += "\x1B[?6h"), r5.reverseWraparoundMode && (e += "\x1B[?45h"), r5.sendFocusMode && (e += "\x1B[?1004h"), r5.wraparoundMode === false && (e += "\x1B[?7l"), r5.mouseTrackingMode !== "none") switch (r5.mouseTrackingMode) {
      case "x10":
        e += "\x1B[?9h";
        break;
      case "vt200":
        e += "\x1B[?1000h";
        break;
      case "drag":
        e += "\x1B[?1002h";
        break;
      case "any":
        e += "\x1B[?1003h";
        break;
    }
    return e;
  }
  serialize(o) {
    if (!this._terminal) throw new Error("Cannot use addon until it has been loaded");
    let e = o?.range ? this._serializeBufferByRange(this._terminal, this._terminal.buffer.normal, o.range, true) : this._serializeBufferByScrollback(this._terminal, this._terminal.buffer.normal, o?.scrollback);
    if (!o?.excludeAltBuffer && this._terminal.buffer.active.type === "alternate") {
      let r5 = this._serializeBufferByScrollback(this._terminal, this._terminal.buffer.alternate, void 0);
      e += `\x1B[?1049h\x1B[H${r5}`;
    }
    return o?.excludeModes || (e += this._serializeModes(this._terminal)), e;
  }
  serializeAsHTML(o) {
    if (!this._terminal) throw new Error("Cannot use addon until it has been loaded");
    return this._serializeBufferAsHTML(this._terminal, o || {});
  }
  dispose() {
  }
}, M$2 = class M extends S$1 {
  constructor(e, r5, t) {
    super(e);
    this._terminal = r5;
    this._options = t;
    this._currentRow = "";
    this._htmlContent = "";
    r5._core._themeService ? this._ansiColors = r5._core._themeService.colors.ansi : this._ansiColors = E;
  }
  _padStart(e, r5, t) {
    return r5 = r5 >> 0, t = t ?? " ", e.length > r5 ? e : (r5 -= e.length, r5 > t.length && (t += t.repeat(r5 / t.length)), t.slice(0, r5) + e);
  }
  _beforeSerialize(e, r5, t) {
    this._htmlContent += "<html><body><!--StartFragment--><pre>";
    let a = "#000000", s = "#ffffff";
    (this._options.includeGlobalBackground ?? false) && (a = this._terminal.options.theme?.foreground ?? "#ffffff", s = this._terminal.options.theme?.background ?? "#000000");
    let i = [];
    i.push("color: " + a + ";"), i.push("background-color: " + s + ";"), i.push("font-family: " + this._terminal.options.fontFamily + ";"), i.push("font-size: " + this._terminal.options.fontSize + "px;"), this._htmlContent += "<div style='" + i.join(" ") + "'>";
  }
  _afterSerialize() {
    this._htmlContent += "</div>", this._htmlContent += "</pre><!--EndFragment--></body></html>";
  }
  _rowEnd(e, r5) {
    this._htmlContent += "<div><span>" + this._currentRow + "</span></div>", this._currentRow = "";
  }
  _getHexColor(e, r5) {
    let t = r5 ? e.getFgColor() : e.getBgColor();
    if (r5 ? e.isFgRGB() : e.isBgRGB()) return "#" + [t >> 16 & 255, t >> 8 & 255, t & 255].map((s) => this._padStart(s.toString(16), 2, "0")).join("");
    if (r5 ? e.isFgPalette() : e.isBgPalette()) return this._ansiColors[t].css;
  }
  _diffStyle(e, r5) {
    let t = [], a = !T(e, r5), s = !w$1(e, r5), i = !z$1(e, r5);
    if (a || s || i) {
      let n10 = this._getHexColor(e, true);
      n10 && t.push("color: " + n10 + ";");
      let l = this._getHexColor(e, false);
      return l && t.push("background-color: " + l + ";"), e.isInverse() && t.push("color: #000000; background-color: #BFBFBF;"), e.isBold() && t.push("font-weight: bold;"), e.isUnderline() && e.isOverline() ? t.push("text-decoration: overline underline;") : e.isUnderline() ? t.push("text-decoration: underline;") : e.isOverline() && t.push("text-decoration: overline;"), e.isBlink() && t.push("text-decoration: blink;"), e.isInvisible() && t.push("visibility: hidden;"), e.isItalic() && t.push("font-style: italic;"), e.isDim() && t.push("opacity: 0.5;"), e.isStrikethrough() && t.push("text-decoration: line-through;"), t;
    }
  }
  _nextCell(e, r5, t, a) {
    if (e.getWidth() === 0) return;
    let i = e.getChars() === "", n10 = this._diffStyle(e, r5);
    n10 && (this._currentRow += n10.length === 0 ? "</span><span>" : "</span><span style='" + n10.join(" ") + "'>"), i ? this._currentRow += " " : this._currentRow += O(e.getChars());
  }
  _serializeString() {
    return this._htmlContent;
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
var ue = [[768, 879], [1155, 1158], [1160, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1539], [1552, 1557], [1611, 1630], [1648, 1648], [1750, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2305, 2306], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2388], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2672, 2673], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2883], [2893, 2893], [2902, 2902], [2946, 2946], [3008, 3008], [3021, 3021], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3393, 3395], [3405, 3405], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3769], [3771, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3984, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4146], [4150, 4151], [4153, 4153], [4184, 4185], [4448, 4607], [4959, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6157], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7616, 7626], [7678, 7679], [8203, 8207], [8234, 8238], [8288, 8291], [8298, 8303], [8400, 8431], [12330, 12335], [12441, 12442], [43014, 43014], [43019, 43019], [43045, 43046], [64286, 64286], [65024, 65039], [65056, 65059], [65279, 65279], [65529, 65531]], qe$1 = [[68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [917505, 917505], [917536, 917631], [917760, 917999]], A$1;
function He$1(r5, e) {
  let t = 0, n10 = e.length - 1, o;
  if (r5 < e[0][0] || r5 > e[n10][1]) return false;
  for (; n10 >= t; ) if (o = t + n10 >> 1, r5 > e[o][1]) t = o + 1;
  else if (r5 < e[o][0]) n10 = o - 1;
  else return true;
  return false;
}
var H = class {
  constructor() {
    this.version = "6";
    if (!A$1) {
      A$1 = new Uint8Array(65536), A$1.fill(1), A$1[0] = 0, A$1.fill(0, 1, 32), A$1.fill(0, 127, 160), A$1.fill(2, 4352, 4448), A$1[9001] = 2, A$1[9002] = 2, A$1.fill(2, 11904, 42192), A$1[12351] = 1, A$1.fill(2, 44032, 55204), A$1.fill(2, 63744, 64256), A$1.fill(2, 65040, 65050), A$1.fill(2, 65072, 65136), A$1.fill(2, 65280, 65377), A$1.fill(2, 65504, 65511);
      for (let e = 0; e < ue.length; ++e) A$1.fill(0, ue[e][0], ue[e][1] + 1);
    }
  }
  wcwidth(e) {
    return e < 32 ? 0 : e < 127 ? 1 : e < 65536 ? A$1[e] : He$1(e, qe$1) ? 0 : e >= 131072 && e <= 196605 || e >= 196608 && e <= 262141 ? 2 : 1;
  }
  charProperties(e, t) {
    let n10 = this.wcwidth(e), o = n10 === 0 && t !== 0;
    if (o) {
      let d = w.extractWidth(t);
      d === 0 ? o = false : d > n10 && (n10 = d);
    }
    return w.createPropertyValue(0, n10, o);
  }
};
var de = class {
  constructor() {
    this.listeners = [], this.unexpectedErrorHandler = function(e) {
      setTimeout(() => {
        throw e.stack ? J$1.isErrorNoTelemetry(e) ? new J$1(e.message + `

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
}, Ge$1 = new de();
function Y$1(r5) {
  Je$1(r5) || Ge$1.onUnexpectedError(r5);
}
var ce = "Canceled";
function Je$1(r5) {
  return r5 instanceof G$1 ? true : r5 instanceof Error && r5.name === ce && r5.message === ce;
}
var G$1 = class G extends Error {
  constructor() {
    super(ce), this.name = this.message;
  }
};
var J$1 = class r extends Error {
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
function pe$1(r5, e) {
  let t = this, n10 = false, o;
  return function() {
    if (n10) return o;
    if (n10 = true, e) ;
    else o = r5.apply(t, arguments);
    return o;
  };
}
var Be$1;
((E2) => {
  function r5(p2) {
    return p2 < 0;
  }
  E2.isLessThan = r5;
  function e(p2) {
    return p2 <= 0;
  }
  E2.isLessThanOrEqual = e;
  function t(p2) {
    return p2 > 0;
  }
  E2.isGreaterThan = t;
  function n10(p2) {
    return p2 === 0;
  }
  E2.isNeitherLessOrGreaterThan = n10, E2.greaterThan = 1, E2.lessThan = -1, E2.neitherLessOrGreaterThan = 0;
})(Be$1 ||= {});
var fe;
((le2) => {
  function r5(u) {
    return u && typeof u == "object" && typeof u[Symbol.iterator] == "function";
  }
  le2.is = r5;
  let e = Object.freeze([]);
  function t() {
    return e;
  }
  le2.empty = t;
  function* n10(u) {
    yield u;
  }
  le2.single = n10;
  function o(u) {
    return r5(u) ? u : n10(u);
  }
  le2.wrap = o;
  function d(u) {
    return u || e;
  }
  le2.from = d;
  function* v2(u) {
    for (let f = u.length - 1; f >= 0; f--) yield u[f];
  }
  le2.reverse = v2;
  function E2(u) {
    return !u || u[Symbol.iterator]().next().done === true;
  }
  le2.isEmpty = E2;
  function p2(u) {
    return u[Symbol.iterator]().next().value;
  }
  le2.first = p2;
  function b2(u, f) {
    let m2 = 0;
    for (let g2 of u) if (f(g2, m2++)) return true;
    return false;
  }
  le2.some = b2;
  function D2(u, f) {
    for (let m2 of u) if (f(m2)) return m2;
  }
  le2.find = D2;
  function* T2(u, f) {
    for (let m2 of u) f(m2) && (yield m2);
  }
  le2.filter = T2;
  function* B2(u, f) {
    let m2 = 0;
    for (let g2 of u) yield f(g2, m2++);
  }
  le2.map = B2;
  function* L(u, f) {
    let m2 = 0;
    for (let g2 of u) yield* f(g2, m2++);
  }
  le2.flatMap = L;
  function* oe(...u) {
    for (let f of u) yield* f;
  }
  le2.concat = oe;
  function z2(u, f, m2) {
    let g2 = m2;
    for (let W of u) g2 = f(g2, W);
    return g2;
  }
  le2.reduce = z2;
  function* k3(u, f, m2 = u.length) {
    for (f < 0 && (f += u.length), m2 < 0 ? m2 += u.length : m2 > u.length && (m2 = u.length); f < m2; f++) yield u[f];
  }
  le2.slice = k3;
  function ae(u, f = Number.POSITIVE_INFINITY) {
    let m2 = [];
    if (f === 0) return [m2, u];
    let g2 = u[Symbol.iterator]();
    for (let W = 0; W < f; W++) {
      let xe2 = g2.next();
      if (xe2.done) return [m2, le2.empty()];
      m2.push(xe2.value);
    }
    return [m2, { [Symbol.iterator]() {
      return g2;
    } }];
  }
  le2.consume = ae;
  async function V2(u) {
    let f = [];
    for await (let m2 of u) f.push(m2);
    return Promise.resolve(f);
  }
  le2.asyncToArray = V2;
})(fe ||= {});
function Te$1(r5) {
  return r5;
}
function he$1(r5, e) {
}
function Pe$1(r5) {
  if (fe.is(r5)) {
    let e = [];
    for (let t of r5) if (t) try {
      t.dispose();
    } catch (n10) {
      e.push(n10);
    }
    if (e.length === 1) throw e[0];
    if (e.length > 1) throw new AggregateError(e, "Encountered errors while disposing of store");
    return Array.isArray(r5) ? [] : r5;
  } else if (r5) return r5.dispose(), r5;
}
function Me$1(...r5) {
  let e = me$1(() => Pe$1(r5));
  return e;
}
function me$1(r5) {
  let e = Te$1({ dispose: pe$1(() => {
    r5();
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
    e && this._toDispose.has(e) && (this._toDispose.delete(e), he$1());
  }
};
te$1.DISABLE_DISPOSED_WARNING = false;
var U$1 = te$1, _ = class {
  constructor() {
    this._store = new U$1();
    he$1(this._store);
  }
  dispose() {
    this._store.dispose();
  }
  _register(e) {
    if (e === this) throw new Error("Cannot register a disposable on itself!");
    return this._store.add(e);
  }
};
_.None = Object.freeze({ dispose() {
} });
var tt$1 = globalThis.performance && typeof globalThis.performance.now == "function", ne = class r2 {
  static create(e) {
    return new r2(e);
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
((Q) => {
  Q.None = () => _.None;
  function t(l, i) {
    return B2(l, () => {
    }, 0, void 0, true, void 0, i);
  }
  Q.defer = t;
  function n10(l) {
    return (i, a = null, s) => {
      let x = false, c;
      return c = l((h) => {
        if (!x) return c ? c.dispose() : x = true, i.call(a, h);
      }, null, s), x && c.dispose(), c;
    };
  }
  Q.once = n10;
  function o(l, i, a) {
    return D2((s, x = null, c) => l((h) => s.call(x, i(h)), null, c), a);
  }
  Q.map = o;
  function d(l, i, a) {
    return D2((s, x = null, c) => l((h) => {
      i(h), s.call(x, h);
    }, null, c), a);
  }
  Q.forEach = d;
  function v2(l, i, a) {
    return D2((s, x = null, c) => l((h) => i(h) && s.call(x, h), null, c), a);
  }
  Q.filter = v2;
  function E2(l) {
    return l;
  }
  Q.signal = E2;
  function p2(...l) {
    return (i, a = null, s) => {
      let x = Me$1(...l.map((c) => c((h) => i.call(a, h))));
      return T2(x, s);
    };
  }
  Q.any = p2;
  function b2(l, i, a, s) {
    let x = a;
    return o(l, (c) => (x = i(x, c), x), s);
  }
  Q.reduce = b2;
  function D2(l, i) {
    let a, s = { onWillAddFirstListener() {
      a = l(x.fire, x);
    }, onDidRemoveLastListener() {
      a?.dispose();
    } };
    let x = new C$1(s);
    return i?.add(x), x.event;
  }
  function T2(l, i) {
    return i instanceof Array ? i.push(l) : i && i.add(l), l;
  }
  function B2(l, i, a = 100, s = false, x = false, c, h) {
    let F2, y2, S3, $2 = 0, j2, Ce = { leakWarningThreshold: c, onWillAddFirstListener() {
      F2 = l((Qe) => {
        $2++, y2 = i(y2, Qe), s && !S3 && (q2.fire(y2), y2 = void 0), j2 = () => {
          let $e2 = y2;
          y2 = void 0, S3 = void 0, (!s || $2 > 1) && q2.fire($e2), $2 = 0;
        }, typeof a == "number" ? (clearTimeout(S3), S3 = setTimeout(j2, a)) : S3 === void 0 && (S3 = 0, queueMicrotask(j2));
      });
    }, onWillRemoveListener() {
      x && $2 > 0 && j2?.();
    }, onDidRemoveLastListener() {
      j2 = void 0, F2.dispose();
    } };
    let q2 = new C$1(Ce);
    return h?.add(q2), q2.event;
  }
  Q.debounce = B2;
  function L(l, i = 0, a) {
    return Q.debounce(l, (s, x) => s ? (s.push(x), s) : [x], i, void 0, true, void 0, a);
  }
  Q.accumulate = L;
  function oe(l, i = (s, x) => s === x, a) {
    let s = true, x;
    return v2(l, (c) => {
      let h = s || !i(c, x);
      return s = false, x = c, h;
    }, a);
  }
  Q.latch = oe;
  function z2(l, i, a) {
    return [Q.filter(l, i, a), Q.filter(l, (s) => !i(s), a)];
  }
  Q.split = z2;
  function k3(l, i = false, a = [], s) {
    let x = a.slice(), c = l((y2) => {
      x ? x.push(y2) : F2.fire(y2);
    });
    s && s.add(c);
    let h = () => {
      x?.forEach((y2) => F2.fire(y2)), x = null;
    }, F2 = new C$1({ onWillAddFirstListener() {
      c || (c = l((y2) => F2.fire(y2)), s && s.add(c));
    }, onDidAddFirstListener() {
      x && (i ? setTimeout(h) : h());
    }, onDidRemoveLastListener() {
      c && c.dispose(), c = null;
    } });
    return s && s.add(F2), F2.event;
  }
  Q.buffer = k3;
  function ae(l, i) {
    return (s, x, c) => {
      let h = i(new le2());
      return l(function(F2) {
        let y2 = h.evaluate(F2);
        y2 !== V2 && s.call(x, y2);
      }, void 0, c);
    };
  }
  Q.chain = ae;
  let V2 = Symbol("HaltChainable");
  class le2 {
    constructor() {
      this.steps = [];
    }
    map(i) {
      return this.steps.push(i), this;
    }
    forEach(i) {
      return this.steps.push((a) => (i(a), a)), this;
    }
    filter(i) {
      return this.steps.push((a) => i(a) ? a : V2), this;
    }
    reduce(i, a) {
      let s = a;
      return this.steps.push((x) => (s = i(s, x), s)), this;
    }
    latch(i = (a, s) => a === s) {
      let a = true, s;
      return this.steps.push((x) => {
        let c = a || !i(x, s);
        return a = false, s = x, c ? x : V2;
      }), this;
    }
    evaluate(i) {
      for (let a of this.steps) if (i = a(i), i === V2) break;
      return i;
    }
  }
  function u(l, i, a = (s) => s) {
    let s = (...F2) => h.fire(a(...F2)), x = () => l.on(i, s), c = () => l.removeListener(i, s), h = new C$1({ onWillAddFirstListener: x, onDidRemoveLastListener: c });
    return h.event;
  }
  Q.fromNodeEventEmitter = u;
  function f(l, i, a = (s) => s) {
    let s = (...F2) => h.fire(a(...F2)), x = () => l.addEventListener(i, s), c = () => l.removeEventListener(i, s), h = new C$1({ onWillAddFirstListener: x, onDidRemoveLastListener: c });
    return h.event;
  }
  Q.fromDOMEventEmitter = f;
  function m2(l) {
    return new Promise((i) => n10(l)(i));
  }
  Q.toPromise = m2;
  function g2(l) {
    let i = new C$1();
    return l.then((a) => {
      i.fire(a);
    }, () => {
      i.fire(void 0);
    }).finally(() => {
      i.dispose();
    }), i.event;
  }
  Q.fromPromise = g2;
  function W(l, i) {
    return l((a) => i.fire(a));
  }
  Q.forward = W;
  function xe2(l, i, a) {
    return i(a), l((s) => i(s));
  }
  Q.runAndSubscribe = xe2;
  class ze2 {
    constructor(i, a) {
      this._observable = i;
      this._counter = 0;
      this._hasChanged = false;
      let s = { onWillAddFirstListener: () => {
        i.addObserver(this);
      }, onDidRemoveLastListener: () => {
        i.removeObserver(this);
      } };
      this.emitter = new C$1(s), a && a.add(this.emitter);
    }
    beginUpdate(i) {
      this._counter++;
    }
    handlePossibleChange(i) {
    }
    handleChange(i, a) {
      this._hasChanged = true;
    }
    endUpdate(i) {
      this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
    }
  }
  function ut2(l, i) {
    return new ze2(l, i).emitter.event;
  }
  Q.fromObservable = ut2;
  function dt2(l) {
    return (i, a, s) => {
      let x = 0, c = false, h = { beginUpdate() {
        x++;
      }, endUpdate() {
        x--, x === 0 && (l.reportChanges(), c && (c = false, i.call(a)));
      }, handlePossibleChange() {
      }, handleChange() {
        c = true;
      } };
      l.addObserver(h), l.reportChanges();
      let F2 = { dispose() {
        l.removeObserver(h);
      } };
      return s instanceof U$1 ? s.add(F2) : Array.isArray(s) && s.push(F2), F2;
    };
  }
  Q.fromObservableLight = dt2;
})(it$1 ||= {});
var M$1 = class M2 {
  constructor(e) {
    this.listenerCount = 0;
    this.invocationCount = 0;
    this.elapsedOverall = 0;
    this.durations = [];
    this.name = `${e}_${M2._idPool++}`, M2.all.add(this);
  }
  start(e) {
    this._stopWatch = new ne(), this.listenerCount = e;
  }
  stop() {
    if (this._stopWatch) {
      let e = this._stopWatch.elapsed();
      this.durations.push(e), this.elapsedOverall += e, this.invocationCount += 1, this._stopWatch = void 0;
    }
  }
};
M$1.all = /* @__PURE__ */ new Set(), M$1._idPool = 0;
var be$1 = M$1, We = -1;
var ie$1 = class ie {
  constructor(e, t, n10 = (ie._idPool++).toString(16).padStart(3, "0")) {
    this._errorHandler = e;
    this.threshold = t;
    this.name = n10;
    this._warnCountdown = 0;
  }
  dispose() {
    this._stacks?.clear();
  }
  check(e, t) {
    let n10 = this.threshold;
    if (n10 <= 0 || t < n10) return;
    this._stacks || (this._stacks = /* @__PURE__ */ new Map());
    let o = this._stacks.get(e.value) || 0;
    if (this._stacks.set(e.value, o + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
      this._warnCountdown = n10 * 0.5;
      let [d, v2] = this.getMostFrequentStack(), E2 = `[${this.name}] potential listener LEAK detected, having ${t} listeners already. MOST frequent listener (${v2}):`;
      console.warn(E2), console.warn(d);
      let p2 = new De$1(E2, d);
      this._errorHandler(p2);
    }
    return () => {
      let d = this._stacks.get(e.value) || 0;
      this._stacks.set(e.value, d - 1);
    };
  }
  getMostFrequentStack() {
    if (!this._stacks) return;
    let e, t = 0;
    for (let [n10, o] of this._stacks) (!e || t < o) && (e = [n10, o], t = o);
    return e;
  }
};
ie$1._idPool = 1;
var Ee$1 = ie$1, K$1 = class r3 {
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
}, De$1 = class De extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerLeakError", this.stack = t;
  }
}, Ae$1 = class Ae extends Error {
  constructor(e, t) {
    super(e), this.name = "ListenerRefusalError", this.stack = t;
  }
}, st$1 = 0, N = class {
  constructor(e) {
    this.value = e;
    this.id = st$1++;
  }
}, ot$1 = 2, re$1;
var C$1 = class C {
  constructor(e) {
    this._size = 0;
    this._options = e, this._leakageMon = this._options?.leakWarningThreshold ? new Ee$1(e?.onListenerError ?? Y$1, this._options?.leakWarningThreshold ?? We) : void 0, this._perfMon = this._options?._profName ? new be$1(this._options._profName) : void 0, this._deliveryQueue = this._options?.deliveryQueue;
  }
  dispose() {
    if (!this._disposed) {
      if (this._disposed = true, this._deliveryQueue?.current === this && this._deliveryQueue.reset(), this._listeners) {
        this._listeners = void 0, this._size = 0;
      }
      this._options?.onDidRemoveLastListener?.(), this._leakageMon?.dispose();
    }
  }
  get event() {
    return this._event ??= (e, t, n10) => {
      if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
        let p2 = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
        console.warn(p2);
        let b2 = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], D2 = new Ae$1(`${p2}. HINT: Stack shows most frequent listener (${b2[1]}-times)`, b2[0]);
        return (this._options?.onListenerError || Y$1)(D2), _.None;
      }
      if (this._disposed) return _.None;
      t && (e = e.bind(t));
      let o = new N(e), d;
      this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (o.stack = K$1.create(), d = this._leakageMon.check(o.stack, this._size + 1)), this._listeners ? this._listeners instanceof N ? (this._deliveryQueue ??= new Fe$1(), this._listeners = [this._listeners, o]) : this._listeners.push(o) : (this._options?.onWillAddFirstListener?.(this), this._listeners = o, this._options?.onDidAddFirstListener?.(this)), this._size++;
      let E2 = me$1(() => {
        d?.(), this._removeListener(o);
      });
      if (n10 instanceof U$1 ? n10.add(E2) : Array.isArray(n10) && n10.push(E2), re$1) ;
      return E2;
    }, this._event;
  }
  _removeListener(e) {
    if (this._options?.onWillRemoveListener?.(this), !this._listeners) return;
    if (this._size === 1) {
      this._listeners = void 0, this._options?.onDidRemoveLastListener?.(this), this._size = 0;
      return;
    }
    let t = this._listeners, n10 = t.indexOf(e);
    if (n10 === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
    this._size--, t[n10] = void 0;
    let o = this._deliveryQueue.current === this;
    if (this._size * ot$1 <= t.length) {
      let d = 0;
      for (let v2 = 0; v2 < t.length; v2++) t[v2] ? t[d++] = t[v2] : o && (this._deliveryQueue.end--, d < this._deliveryQueue.i && this._deliveryQueue.i--);
      t.length = d;
    }
  }
  _deliver(e, t) {
    if (!e) return;
    let n10 = this._options?.onListenerError || Y$1;
    if (!n10) {
      e.value(t);
      return;
    }
    try {
      e.value(t);
    } catch (o) {
      n10(o);
    }
  }
  _deliverQueue(e) {
    let t = e.current._listeners;
    for (; e.i < e.end; ) this._deliver(t[e.i++], e.value);
    e.reset();
  }
  fire(e) {
    if (this._deliveryQueue?.current && (this._deliverQueue(this._deliveryQueue), this._perfMon?.stop()), this._perfMon?.start(this._size), this._listeners) if (this._listeners instanceof N) this._deliver(this._listeners, e);
    else {
      let t = this._deliveryQueue;
      t.enqueue(this, e, this._listeners.length), this._deliverQueue(t);
    }
    this._perfMon?.stop();
  }
  hasListeners() {
    return this._size > 0;
  }
};
var Fe$1 = class Fe {
  constructor() {
    this.i = -1;
    this.end = 0;
  }
  enqueue(e, t, n10) {
    this.i = 0, this.end = n10, this.current = e, this.value = t;
  }
  reset() {
    this.i = this.end, this.current = void 0, this.value = void 0;
  }
};
var w = class r4 {
  constructor() {
    this._providers = /* @__PURE__ */ Object.create(null);
    this._active = "";
    this._onChange = new C$1();
    this.onChange = this._onChange.event;
    let e = new H();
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
  static createPropertyValue(e, t, n10 = false) {
    return (e & 16777215) << 3 | (t & 3) << 1 | (n10 ? 1 : 0);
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
    let t = 0, n10 = 0, o = e.length;
    for (let d = 0; d < o; ++d) {
      let v2 = e.charCodeAt(d);
      if (55296 <= v2 && v2 <= 56319) {
        if (++d >= o) return t + this.wcwidth(v2);
        let b2 = e.charCodeAt(d);
        56320 <= b2 && b2 <= 57343 ? v2 = (v2 - 55296) * 1024 + b2 - 56320 + 65536 : t += this.wcwidth(b2);
      }
      let E2 = this.charProperties(v2, n10), p2 = r4.extractWidth(E2);
      r4.extractShouldJoin(E2) && (p2 -= r4.extractWidth(n10)), t += p2, n10 = E2;
    }
    return t;
  }
  charProperties(e, t) {
    return this._activeProvider.charProperties(e, t);
  }
};
var ye = [[768, 879], [1155, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1541], [1552, 1562], [1564, 1564], [1611, 1631], [1648, 1648], [1750, 1757], [1759, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2045, 2045], [2070, 2073], [2075, 2083], [2085, 2087], [2089, 2093], [2137, 2139], [2259, 2306], [2362, 2362], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2391], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2558, 2558], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2641, 2641], [2672, 2673], [2677, 2677], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2810, 2815], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2884], [2893, 2893], [2902, 2902], [2914, 2915], [2946, 2946], [3008, 3008], [3021, 3021], [3072, 3072], [3076, 3076], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3170, 3171], [3201, 3201], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3328, 3329], [3387, 3388], [3393, 3396], [3405, 3405], [3426, 3427], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3981, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4151], [4153, 4154], [4157, 4158], [4184, 4185], [4190, 4192], [4209, 4212], [4226, 4226], [4229, 4230], [4237, 4237], [4253, 4253], [4448, 4607], [4957, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6158], [6277, 6278], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6683, 6683], [6742, 6742], [6744, 6750], [6752, 6752], [6754, 6754], [6757, 6764], [6771, 6780], [6783, 6783], [6832, 6846], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7040, 7041], [7074, 7077], [7080, 7081], [7083, 7085], [7142, 7142], [7144, 7145], [7149, 7149], [7151, 7153], [7212, 7219], [7222, 7223], [7376, 7378], [7380, 7392], [7394, 7400], [7405, 7405], [7412, 7412], [7416, 7417], [7616, 7673], [7675, 7679], [8203, 8207], [8234, 8238], [8288, 8292], [8294, 8303], [8400, 8432], [11503, 11505], [11647, 11647], [11744, 11775], [12330, 12333], [12441, 12442], [42607, 42610], [42612, 42621], [42654, 42655], [42736, 42737], [43010, 43010], [43014, 43014], [43019, 43019], [43045, 43046], [43204, 43205], [43232, 43249], [43263, 43263], [43302, 43309], [43335, 43345], [43392, 43394], [43443, 43443], [43446, 43449], [43452, 43453], [43493, 43493], [43561, 43566], [43569, 43570], [43573, 43574], [43587, 43587], [43596, 43596], [43644, 43644], [43696, 43696], [43698, 43700], [43703, 43704], [43710, 43711], [43713, 43713], [43756, 43757], [43766, 43766], [44005, 44005], [44008, 44008], [44013, 44013], [64286, 64286], [65024, 65039], [65056, 65071], [65279, 65279], [65529, 65531]], lt$1 = [[66045, 66045], [66272, 66272], [66422, 66426], [68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [68325, 68326], [68900, 68903], [69446, 69456], [69633, 69633], [69688, 69702], [69759, 69761], [69811, 69814], [69817, 69818], [69821, 69821], [69837, 69837], [69888, 69890], [69927, 69931], [69933, 69940], [70003, 70003], [70016, 70017], [70070, 70078], [70089, 70092], [70191, 70193], [70196, 70196], [70198, 70199], [70206, 70206], [70367, 70367], [70371, 70378], [70400, 70401], [70459, 70460], [70464, 70464], [70502, 70508], [70512, 70516], [70712, 70719], [70722, 70724], [70726, 70726], [70750, 70750], [70835, 70840], [70842, 70842], [70847, 70848], [70850, 70851], [71090, 71093], [71100, 71101], [71103, 71104], [71132, 71133], [71219, 71226], [71229, 71229], [71231, 71232], [71339, 71339], [71341, 71341], [71344, 71349], [71351, 71351], [71453, 71455], [71458, 71461], [71463, 71467], [71727, 71735], [71737, 71738], [72148, 72151], [72154, 72155], [72160, 72160], [72193, 72202], [72243, 72248], [72251, 72254], [72263, 72263], [72273, 72278], [72281, 72283], [72330, 72342], [72344, 72345], [72752, 72758], [72760, 72765], [72767, 72767], [72850, 72871], [72874, 72880], [72882, 72883], [72885, 72886], [73009, 73014], [73018, 73018], [73020, 73021], [73023, 73029], [73031, 73031], [73104, 73105], [73109, 73109], [73111, 73111], [73459, 73460], [78896, 78904], [92912, 92916], [92976, 92982], [94031, 94031], [94095, 94098], [113821, 113822], [113824, 113827], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [121344, 121398], [121403, 121452], [121461, 121461], [121476, 121476], [121499, 121503], [121505, 121519], [122880, 122886], [122888, 122904], [122907, 122913], [122915, 122916], [122918, 122922], [123184, 123190], [123628, 123631], [125136, 125142], [125252, 125258], [917505, 917505], [917536, 917631], [917760, 917999]], ge$1 = [[4352, 4447], [8986, 8987], [9001, 9002], [9193, 9196], [9200, 9200], [9203, 9203], [9725, 9726], [9748, 9749], [9800, 9811], [9855, 9855], [9875, 9875], [9889, 9889], [9898, 9899], [9917, 9918], [9924, 9925], [9934, 9934], [9940, 9940], [9962, 9962], [9970, 9971], [9973, 9973], [9978, 9978], [9981, 9981], [9989, 9989], [9994, 9995], [10024, 10024], [10060, 10060], [10062, 10062], [10067, 10069], [10071, 10071], [10133, 10135], [10160, 10160], [10175, 10175], [11035, 11036], [11088, 11088], [11093, 11093], [11904, 11929], [11931, 12019], [12032, 12245], [12272, 12283], [12288, 12329], [12334, 12350], [12353, 12438], [12443, 12543], [12549, 12591], [12593, 12686], [12688, 12730], [12736, 12771], [12784, 12830], [12832, 12871], [12880, 19903], [19968, 42124], [42128, 42182], [43360, 43388], [44032, 55203], [63744, 64255], [65040, 65049], [65072, 65106], [65108, 65126], [65128, 65131], [65281, 65376], [65504, 65510]], xt$1 = [[94176, 94179], [94208, 100343], [100352, 101106], [110592, 110878], [110928, 110930], [110948, 110951], [110960, 111355], [126980, 126980], [127183, 127183], [127374, 127374], [127377, 127386], [127488, 127490], [127504, 127547], [127552, 127560], [127568, 127569], [127584, 127589], [127744, 127776], [127789, 127797], [127799, 127868], [127870, 127891], [127904, 127946], [127951, 127955], [127968, 127984], [127988, 127988], [127992, 128062], [128064, 128064], [128066, 128252], [128255, 128317], [128331, 128334], [128336, 128359], [128378, 128378], [128405, 128406], [128420, 128420], [128507, 128591], [128640, 128709], [128716, 128716], [128720, 128722], [128725, 128725], [128747, 128748], [128756, 128762], [128992, 129003], [129293, 129393], [129395, 129398], [129402, 129442], [129445, 129450], [129454, 129482], [129485, 129535], [129648, 129651], [129656, 129658], [129664, 129666], [129680, 129685], [131072, 196605], [196608, 262141]], I;
function je$1(r5, e) {
  let t = 0, n10 = e.length - 1, o;
  if (r5 < e[0][0] || r5 > e[n10][1]) return false;
  for (; n10 >= t; ) if (o = t + n10 >> 1, r5 > e[o][1]) t = o + 1;
  else if (r5 < e[o][0]) n10 = o - 1;
  else return true;
  return false;
}
var se = class {
  constructor() {
    this.version = "11";
    if (!I) {
      I = new Uint8Array(65536), I.fill(1), I[0] = 0, I.fill(0, 1, 32), I.fill(0, 127, 160);
      for (let e = 0; e < ye.length; ++e) I.fill(0, ye[e][0], ye[e][1] + 1);
      for (let e = 0; e < ge$1.length; ++e) I.fill(2, ge$1[e][0], ge$1[e][1] + 1);
    }
  }
  wcwidth(e) {
    return e < 32 ? 0 : e < 127 ? 1 : e < 65536 ? I[e] : je$1(e, lt$1) ? 0 : je$1(e, xt$1) ? 2 : 1;
  }
  charProperties(e, t) {
    let n10 = this.wcwidth(e), o = n10 === 0 && t !== 0;
    if (o) {
      let d = w.extractWidth(t);
      d === 0 ? o = false : d > n10 && (n10 = d);
    }
    return w.createPropertyValue(0, n10, o);
  }
};
var Ke$1 = class Ke {
  activate(e) {
    e.unicode.register(new se());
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
var K = (n10, t, e, r5) => {
  for (var i = t, s = n10.length - 1, a; s >= 0; s--) (a = n10[s]) && (i = a(i) || i);
  return i;
}, F = (n10, t) => (e, r5) => t(e, r5, n10);
function $(n10) {
  return n10 > 65535 ? (n10 -= 65536, String.fromCharCode((n10 >> 10) + 55296) + String.fromCharCode(n10 % 1024 + 56320)) : String.fromCharCode(n10);
}
function le(n10, t = 0, e = n10.length) {
  let r5 = "";
  for (let i = t; i < e; ++i) {
    let s = n10[i];
    s > 65535 ? (s -= 65536, r5 += String.fromCharCode((s >> 10) + 55296) + String.fromCharCode(s % 1024 + 56320)) : r5 += String.fromCharCode(s);
  }
  return r5;
}
var Ge = class {
  constructor() {
    this._interim = 0;
  }
  clear() {
    this._interim = 0;
  }
  decode(t, e) {
    let r5 = t.length;
    if (!r5) return 0;
    let i = 0, s = 0;
    if (this._interim) {
      let a = t.charCodeAt(s++);
      56320 <= a && a <= 57343 ? e[i++] = (this._interim - 55296) * 1024 + a - 56320 + 65536 : (e[i++] = this._interim, e[i++] = a), this._interim = 0;
    }
    for (let a = s; a < r5; ++a) {
      let l = t.charCodeAt(a);
      if (55296 <= l && l <= 56319) {
        if (++a >= r5) return this._interim = l, i;
        let c = t.charCodeAt(a);
        56320 <= c && c <= 57343 ? e[i++] = (l - 55296) * 1024 + c - 56320 + 65536 : (e[i++] = l, e[i++] = c);
        continue;
      }
      l !== 65279 && (e[i++] = l);
    }
    return i;
  }
}, Ke2 = class {
  constructor() {
    this.interim = new Uint8Array(3);
  }
  clear() {
    this.interim.fill(0);
  }
  decode(t, e) {
    let r5 = t.length;
    if (!r5) return 0;
    let i = 0, s, a, l, c, u = 0, m2 = 0;
    if (this.interim[0]) {
      let x = false, v2 = this.interim[0];
      v2 &= (v2 & 224) === 192 ? 31 : (v2 & 240) === 224 ? 15 : 7;
      let _2 = 0, d;
      for (; (d = this.interim[++_2] & 63) && _2 < 4; ) v2 <<= 6, v2 |= d;
      let R = (this.interim[0] & 224) === 192 ? 2 : (this.interim[0] & 240) === 224 ? 3 : 4, w2 = R - _2;
      for (; m2 < w2; ) {
        if (m2 >= r5) return 0;
        if (d = t[m2++], (d & 192) !== 128) {
          m2--, x = true;
          break;
        } else this.interim[_2++] = d, v2 <<= 6, v2 |= d & 63;
      }
      x || (R === 2 ? v2 < 128 ? m2-- : e[i++] = v2 : R === 3 ? v2 < 2048 || v2 >= 55296 && v2 <= 57343 || v2 === 65279 || (e[i++] = v2) : v2 < 65536 || v2 > 1114111 || (e[i++] = v2)), this.interim.fill(0);
    }
    let o = r5 - 4, h = m2;
    for (; h < r5; ) {
      for (; h < o && !((s = t[h]) & 128) && !((a = t[h + 1]) & 128) && !((l = t[h + 2]) & 128) && !((c = t[h + 3]) & 128); ) e[i++] = s, e[i++] = a, e[i++] = l, e[i++] = c, h += 4;
      if (s = t[h++], s < 128) e[i++] = s;
      else if ((s & 224) === 192) {
        if (h >= r5) return this.interim[0] = s, i;
        if (a = t[h++], (a & 192) !== 128) {
          h--;
          continue;
        }
        if (u = (s & 31) << 6 | a & 63, u < 128) {
          h--;
          continue;
        }
        e[i++] = u;
      } else if ((s & 240) === 224) {
        if (h >= r5) return this.interim[0] = s, i;
        if (a = t[h++], (a & 192) !== 128) {
          h--;
          continue;
        }
        if (h >= r5) return this.interim[0] = s, this.interim[1] = a, i;
        if (l = t[h++], (l & 192) !== 128) {
          h--;
          continue;
        }
        if (u = (s & 15) << 12 | (a & 63) << 6 | l & 63, u < 2048 || u >= 55296 && u <= 57343 || u === 65279) continue;
        e[i++] = u;
      } else if ((s & 248) === 240) {
        if (h >= r5) return this.interim[0] = s, i;
        if (a = t[h++], (a & 192) !== 128) {
          h--;
          continue;
        }
        if (h >= r5) return this.interim[0] = s, this.interim[1] = a, i;
        if (l = t[h++], (l & 192) !== 128) {
          h--;
          continue;
        }
        if (h >= r5) return this.interim[0] = s, this.interim[1] = a, this.interim[2] = l, i;
        if (c = t[h++], (c & 192) !== 128) {
          h--;
          continue;
        }
        if (u = (s & 7) << 18 | (a & 63) << 12 | (l & 63) << 6 | c & 63, u < 65536 || u > 1114111) continue;
        e[i++] = u;
      }
    }
    return i;
  }
};
var Ve = "";
var ze = " ";
var te2 = class n {
  constructor() {
    this.fg = 0;
    this.bg = 0;
    this.extended = new re();
  }
  static toColorRGB(t) {
    return [t >>> 16 & 255, t >>> 8 & 255, t & 255];
  }
  static fromColorRGB(t) {
    return (t[0] & 255) << 16 | (t[1] & 255) << 8 | t[2] & 255;
  }
  clone() {
    let t = new n();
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
}, re = class n2 {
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
    return new n2(this._ext, this._urlId);
  }
  isEmpty() {
    return this.underlineStyle === 0 && this._urlId === 0;
  }
};
var G2 = class n3 extends te2 {
  constructor() {
    super(...arguments);
    this.content = 0;
    this.fg = 0;
    this.bg = 0;
    this.extended = new re();
    this.combinedData = "";
  }
  static fromCharData(e) {
    let r5 = new n3();
    return r5.setFromCharData(e), r5;
  }
  isCombined() {
    return this.content & 2097152;
  }
  getWidth() {
    return this.content >> 22;
  }
  getChars() {
    return this.content & 2097152 ? this.combinedData : this.content & 2097151 ? $(this.content & 2097151) : "";
  }
  getCode() {
    return this.isCombined() ? this.combinedData.charCodeAt(this.combinedData.length - 1) : this.content & 2097151;
  }
  setFromCharData(e) {
    this.fg = e[0], this.bg = 0;
    let r5 = false;
    if (e[1].length > 2) r5 = true;
    else if (e[1].length === 2) {
      let i = e[1].charCodeAt(0);
      if (55296 <= i && i <= 56319) {
        let s = e[1].charCodeAt(1);
        56320 <= s && s <= 57343 ? this.content = (i - 55296) * 1024 + s - 56320 + 65536 | e[2] << 22 : r5 = true;
      } else r5 = true;
    } else this.content = e[1].charCodeAt(0) | e[2] << 22;
    r5 && (this.combinedData = e[1], this.content = 2097152 | e[2] << 22);
  }
  getAsCharData() {
    return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
  }
};
var qe = class {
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
    if (!(t < 0 || t >= this._line.length)) return e ? (this._line.loadCell(t, e), e) : this._line.loadCell(t, new G2());
  }
  translateToString(t, e, r5) {
    return this._line.translateToString(t, e, r5);
  }
};
var De2 = class {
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
    if (e) return new qe(e);
  }
  getNullCell() {
    return new G2();
  }
};
var kt = class {
  constructor() {
    this.listeners = [], this.unexpectedErrorHandler = function(t) {
      setTimeout(() => {
        throw t.stack ? je.isErrorNoTelemetry(t) ? new je(t.message + `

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
}, ni = new kt();
function Xe(n10) {
  oi(n10) || ni.onUnexpectedError(n10);
}
var Bt = "Canceled";
function oi(n10) {
  return n10 instanceof $e ? true : n10 instanceof Error && n10.name === Bt && n10.message === Bt;
}
var $e = class extends Error {
  constructor() {
    super(Bt), this.name = this.message;
  }
};
var je = class n4 extends Error {
  constructor(t) {
    super(t), this.name = "CodeExpectedError";
  }
  static fromError(t) {
    if (t instanceof n4) return t;
    let e = new n4();
    return e.message = t.message, e.stack = t.stack, e;
  }
  static isErrorNoTelemetry(t) {
    return t.name === "CodeExpectedError";
  }
};
var fr;
((l) => {
  function n10(c) {
    return c < 0;
  }
  l.isLessThan = n10;
  function t(c) {
    return c <= 0;
  }
  l.isLessThanOrEqual = t;
  function e(c) {
    return c > 0;
  }
  l.isGreaterThan = e;
  function r5(c) {
    return c === 0;
  }
  l.isNeitherLessOrGreaterThan = r5, l.greaterThan = 1, l.lessThan = -1, l.neitherLessOrGreaterThan = 0;
})(fr ||= {});
function Lt(n10, t) {
  let e = this, r5 = false, i;
  return function() {
    if (r5) return i;
    if (r5 = true, t) ;
    else i = n10.apply(e, arguments);
    return i;
  };
}
var Mt;
((L) => {
  function n10(g2) {
    return g2 && typeof g2 == "object" && typeof g2[Symbol.iterator] == "function";
  }
  L.is = n10;
  let t = Object.freeze([]);
  function e() {
    return t;
  }
  L.empty = e;
  function* r5(g2) {
    yield g2;
  }
  L.single = r5;
  function i(g2) {
    return n10(g2) ? g2 : r5(g2);
  }
  L.wrap = i;
  function s(g2) {
    return g2 || t;
  }
  L.from = s;
  function* a(g2) {
    for (let D2 = g2.length - 1; D2 >= 0; D2--) yield g2[D2];
  }
  L.reverse = a;
  function l(g2) {
    return !g2 || g2[Symbol.iterator]().next().done === true;
  }
  L.isEmpty = l;
  function c(g2) {
    return g2[Symbol.iterator]().next().value;
  }
  L.first = c;
  function u(g2, D2) {
    let E2 = 0;
    for (let W of g2) if (D2(W, E2++)) return true;
    return false;
  }
  L.some = u;
  function m2(g2, D2) {
    for (let E2 of g2) if (D2(E2)) return E2;
  }
  L.find = m2;
  function* o(g2, D2) {
    for (let E2 of g2) D2(E2) && (yield E2);
  }
  L.filter = o;
  function* h(g2, D2) {
    let E2 = 0;
    for (let W of g2) yield D2(W, E2++);
  }
  L.map = h;
  function* x(g2, D2) {
    let E2 = 0;
    for (let W of g2) yield* D2(W, E2++);
  }
  L.flatMap = x;
  function* v2(...g2) {
    for (let D2 of g2) yield* D2;
  }
  L.concat = v2;
  function _2(g2, D2, E2) {
    let W = E2;
    for (let se2 of g2) W = D2(W, se2);
    return W;
  }
  L.reduce = _2;
  function* d(g2, D2, E2 = g2.length) {
    for (D2 < 0 && (D2 += g2.length), E2 < 0 ? E2 += g2.length : E2 > g2.length && (E2 = g2.length); D2 < E2; D2++) yield g2[D2];
  }
  L.slice = d;
  function R(g2, D2 = Number.POSITIVE_INFINITY) {
    let E2 = [];
    if (D2 === 0) return [E2, g2];
    let W = g2[Symbol.iterator]();
    for (let se2 = 0; se2 < D2; se2++) {
      let ye2 = W.next();
      if (ye2.done) return [E2, L.empty()];
      E2.push(ye2.value);
    }
    return [E2, { [Symbol.iterator]() {
      return W;
    } }];
  }
  L.consume = R;
  async function w2(g2) {
    let D2 = [];
    for await (let E2 of g2) D2.push(E2);
    return Promise.resolve(D2);
  }
  L.asyncToArray = w2;
})(Mt ||= {});
function tt(n10) {
  return n10;
}
function Ae2(n10, t) {
}
function it(n10) {
  if (Mt.is(n10)) {
    let t = [];
    for (let e of n10) if (e) try {
      e.dispose();
    } catch (r5) {
      t.push(r5);
    }
    if (t.length === 1) throw t[0];
    if (t.length > 1) throw new AggregateError(t, "Encountered errors while disposing of store");
    return Array.isArray(n10) ? [] : n10;
  } else if (n10) return n10.dispose(), n10;
}
function xr(...n10) {
  let t = J(() => it(n10));
  return t;
}
function J(n10) {
  let t = tt({ dispose: Lt(() => {
    n10();
  }) });
  return t;
}
var et = class et2 {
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
      it(this._toDispose);
    } finally {
      this._toDispose.clear();
    }
  }
  add(t) {
    if (!t) return t;
    if (t === this) throw new Error("Cannot register a disposable on itself!");
    return this._isDisposed ? et2.DISABLE_DISPOSED_WARNING || console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack) : this._toDispose.add(t), t;
  }
  delete(t) {
    if (t) {
      if (t === this) throw new Error("Cannot dispose a disposable on itself!");
      this._toDispose.delete(t), t.dispose();
    }
  }
  deleteAndLeak(t) {
    t && this._toDispose.has(t) && (this._toDispose.delete(t), Ae2());
  }
};
et.DISABLE_DISPOSED_WARNING = false;
var he = et, A = class {
  constructor() {
    this._store = new he();
    Ae2(this._store);
  }
  dispose() {
    this._store.dispose();
  }
  _register(t) {
    if (t === this) throw new Error("Cannot register a disposable on itself!");
    return this._store.add(t);
  }
};
A.None = Object.freeze({ dispose() {
} });
var Je = class {
  constructor() {
    this._isDisposed = false;
  }
  get value() {
    return this._isDisposed ? void 0 : this._value;
  }
  set value(t) {
    this._isDisposed || t === this._value || (this._value?.dispose(), this._value = t);
  }
  clear() {
    this.value = void 0;
  }
  dispose() {
    this._isDisposed = true, this._value?.dispose(), this._value = void 0;
  }
  clearAndLeak() {
    let t = this._value;
    return this._value = void 0, t;
  }
};
var di = globalThis.performance && typeof globalThis.performance.now == "function", st = class n5 {
  static create(t) {
    return new n5(t);
  }
  constructor(t) {
    this._now = di && t === false ? Date.now : globalThis.performance.now.bind(globalThis.performance), this._startTime = this._now(), this._stopTime = -1;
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
var V;
((oe) => {
  oe.None = () => A.None;
  function e(T2, b2) {
    return h(T2, () => {
    }, 0, void 0, true, void 0, b2);
  }
  oe.defer = e;
  function r5(T2) {
    return (b2, f = null, I2) => {
      let p2 = false, y2;
      return y2 = T2((O2) => {
        if (!p2) return y2 ? y2.dispose() : p2 = true, b2.call(f, O2);
      }, null, I2), p2 && y2.dispose(), y2;
    };
  }
  oe.once = r5;
  function i(T2, b2, f) {
    return m2((I2, p2 = null, y2) => T2((O2) => I2.call(p2, b2(O2)), null, y2), f);
  }
  oe.map = i;
  function s(T2, b2, f) {
    return m2((I2, p2 = null, y2) => T2((O2) => {
      b2(O2), I2.call(p2, O2);
    }, null, y2), f);
  }
  oe.forEach = s;
  function a(T2, b2, f) {
    return m2((I2, p2 = null, y2) => T2((O2) => b2(O2) && I2.call(p2, O2), null, y2), f);
  }
  oe.filter = a;
  function l(T2) {
    return T2;
  }
  oe.signal = l;
  function c(...T2) {
    return (b2, f = null, I2) => {
      let p2 = xr(...T2.map((y2) => y2((O2) => b2.call(f, O2))));
      return o(p2, I2);
    };
  }
  oe.any = c;
  function u(T2, b2, f, I2) {
    let p2 = f;
    return i(T2, (y2) => (p2 = b2(p2, y2), p2), I2);
  }
  oe.reduce = u;
  function m2(T2, b2) {
    let f, I2 = { onWillAddFirstListener() {
      f = T2(p2.fire, p2);
    }, onDidRemoveLastListener() {
      f?.dispose();
    } };
    let p2 = new S2(I2);
    return b2?.add(p2), p2.event;
  }
  function o(T2, b2) {
    return b2 instanceof Array ? b2.push(T2) : b2 && b2.add(T2), T2;
  }
  function h(T2, b2, f = 100, I2 = false, p2 = false, y2, O2) {
    let N2, H2, ae, Ue = 0, Ce, ar = { leakWarningThreshold: y2, onWillAddFirstListener() {
      N2 = T2((Zr) => {
        Ue++, H2 = b2(H2, Zr), I2 && !ae && (We2.fire(H2), H2 = void 0), Ce = () => {
          let ei = H2;
          H2 = void 0, ae = void 0, (!I2 || Ue > 1) && We2.fire(ei), Ue = 0;
        }, typeof f == "number" ? (clearTimeout(ae), ae = setTimeout(Ce, f)) : ae === void 0 && (ae = 0, queueMicrotask(Ce));
      });
    }, onWillRemoveListener() {
      p2 && Ue > 0 && Ce?.();
    }, onDidRemoveLastListener() {
      Ce = void 0, N2.dispose();
    } };
    let We2 = new S2(ar);
    return O2?.add(We2), We2.event;
  }
  oe.debounce = h;
  function x(T2, b2 = 0, f) {
    return oe.debounce(T2, (I2, p2) => I2 ? (I2.push(p2), I2) : [p2], b2, void 0, true, void 0, f);
  }
  oe.accumulate = x;
  function v2(T2, b2 = (I2, p2) => I2 === p2, f) {
    let I2 = true, p2;
    return a(T2, (y2) => {
      let O2 = I2 || !b2(y2, p2);
      return I2 = false, p2 = y2, O2;
    }, f);
  }
  oe.latch = v2;
  function _2(T2, b2, f) {
    return [oe.filter(T2, b2, f), oe.filter(T2, (I2) => !b2(I2), f)];
  }
  oe.split = _2;
  function d(T2, b2 = false, f = [], I2) {
    let p2 = f.slice(), y2 = T2((H2) => {
      p2 ? p2.push(H2) : N2.fire(H2);
    });
    I2 && I2.add(y2);
    let O2 = () => {
      p2?.forEach((H2) => N2.fire(H2)), p2 = null;
    }, N2 = new S2({ onWillAddFirstListener() {
      y2 || (y2 = T2((H2) => N2.fire(H2)), I2 && I2.add(y2));
    }, onDidAddFirstListener() {
      p2 && (b2 ? setTimeout(O2) : O2());
    }, onDidRemoveLastListener() {
      y2 && y2.dispose(), y2 = null;
    } });
    return I2 && I2.add(N2), N2.event;
  }
  oe.buffer = d;
  function R(T2, b2) {
    return (I2, p2, y2) => {
      let O2 = b2(new L());
      return T2(function(N2) {
        let H2 = O2.evaluate(N2);
        H2 !== w2 && I2.call(p2, H2);
      }, void 0, y2);
    };
  }
  oe.chain = R;
  let w2 = Symbol("HaltChainable");
  class L {
    constructor() {
      this.steps = [];
    }
    map(b2) {
      return this.steps.push(b2), this;
    }
    forEach(b2) {
      return this.steps.push((f) => (b2(f), f)), this;
    }
    filter(b2) {
      return this.steps.push((f) => b2(f) ? f : w2), this;
    }
    reduce(b2, f) {
      let I2 = f;
      return this.steps.push((p2) => (I2 = b2(I2, p2), I2)), this;
    }
    latch(b2 = (f, I2) => f === I2) {
      let f = true, I2;
      return this.steps.push((p2) => {
        let y2 = f || !b2(p2, I2);
        return f = false, I2 = p2, y2 ? p2 : w2;
      }), this;
    }
    evaluate(b2) {
      for (let f of this.steps) if (b2 = f(b2), b2 === w2) break;
      return b2;
    }
  }
  function g2(T2, b2, f = (I2) => I2) {
    let I2 = (...N2) => O2.fire(f(...N2)), p2 = () => T2.on(b2, I2), y2 = () => T2.removeListener(b2, I2), O2 = new S2({ onWillAddFirstListener: p2, onDidRemoveLastListener: y2 });
    return O2.event;
  }
  oe.fromNodeEventEmitter = g2;
  function D2(T2, b2, f = (I2) => I2) {
    let I2 = (...N2) => O2.fire(f(...N2)), p2 = () => T2.addEventListener(b2, I2), y2 = () => T2.removeEventListener(b2, I2), O2 = new S2({ onWillAddFirstListener: p2, onDidRemoveLastListener: y2 });
    return O2.event;
  }
  oe.fromDOMEventEmitter = D2;
  function E2(T2) {
    return new Promise((b2) => r5(T2)(b2));
  }
  oe.toPromise = E2;
  function W(T2) {
    let b2 = new S2();
    return T2.then((f) => {
      b2.fire(f);
    }, () => {
      b2.fire(void 0);
    }).finally(() => {
      b2.dispose();
    }), b2.event;
  }
  oe.fromPromise = W;
  function se2(T2, b2) {
    return T2((f) => b2.fire(f));
  }
  oe.forward = se2;
  function ye2(T2, b2, f) {
    return b2(f), T2((I2) => b2(I2));
  }
  oe.runAndSubscribe = ye2;
  class wt {
    constructor(b2, f) {
      this._observable = b2;
      this._counter = 0;
      this._hasChanged = false;
      let I2 = { onWillAddFirstListener: () => {
        b2.addObserver(this);
      }, onDidRemoveLastListener: () => {
        b2.removeObserver(this);
      } };
      this.emitter = new S2(I2), f && f.add(this.emitter);
    }
    beginUpdate(b2) {
      this._counter++;
    }
    handlePossibleChange(b2) {
    }
    handleChange(b2, f) {
      this._hasChanged = true;
    }
    endUpdate(b2) {
      this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
    }
  }
  function nr(T2, b2) {
    return new wt(T2, b2).emitter.event;
  }
  oe.fromObservable = nr;
  function or(T2) {
    return (b2, f, I2) => {
      let p2 = 0, y2 = false, O2 = { beginUpdate() {
        p2++;
      }, endUpdate() {
        p2--, p2 === 0 && (T2.reportChanges(), y2 && (y2 = false, b2.call(f)));
      }, handlePossibleChange() {
      }, handleChange() {
        y2 = true;
      } };
      T2.addObserver(O2), T2.reportChanges();
      let N2 = { dispose() {
        T2.removeObserver(O2);
      } };
      return I2 instanceof he ? I2.add(N2) : Array.isArray(I2) && I2.push(N2), N2;
    };
  }
  oe.fromObservableLight = or;
})(V ||= {});
var pe = class pe2 {
  constructor(t) {
    this.listenerCount = 0;
    this.invocationCount = 0;
    this.elapsedOverall = 0;
    this.durations = [];
    this.name = `${t}_${pe2._idPool++}`, pe2.all.add(this);
  }
  start(t) {
    this._stopWatch = new st(), this.listenerCount = t;
  }
  stop() {
    if (this._stopWatch) {
      let t = this._stopWatch.elapsed();
      this.durations.push(t), this.elapsedOverall += t, this.invocationCount += 1, this._stopWatch = void 0;
    }
  }
};
pe.all = /* @__PURE__ */ new Set(), pe._idPool = 0;
var Nt = pe, Er = -1;
var ot = class ot2 {
  constructor(t, e, r5 = (ot2._idPool++).toString(16).padStart(3, "0")) {
    this._errorHandler = t;
    this.threshold = e;
    this.name = r5;
    this._warnCountdown = 0;
  }
  dispose() {
    this._stacks?.clear();
  }
  check(t, e) {
    let r5 = this.threshold;
    if (r5 <= 0 || e < r5) return;
    this._stacks || (this._stacks = /* @__PURE__ */ new Map());
    let i = this._stacks.get(t.value) || 0;
    if (this._stacks.set(t.value, i + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
      this._warnCountdown = r5 * 0.5;
      let [s, a] = this.getMostFrequentStack(), l = `[${this.name}] potential listener LEAK detected, having ${e} listeners already. MOST frequent listener (${a}):`;
      console.warn(l), console.warn(s);
      let c = new Ft(l, s);
      this._errorHandler(c);
    }
    return () => {
      let s = this._stacks.get(t.value) || 0;
      this._stacks.set(t.value, s - 1);
    };
  }
  getMostFrequentStack() {
    if (!this._stacks) return;
    let t, e = 0;
    for (let [r5, i] of this._stacks) (!t || e < i) && (t = [r5, i], e = i);
    return t;
  }
};
ot._idPool = 1;
var Ht = ot, Oe = class n6 {
  constructor(t) {
    this.value = t;
  }
  static create() {
    let t = new Error();
    return new n6(t.stack ?? "");
  }
  print() {
    console.warn(this.value.split(`
`).slice(2).join(`
`));
  }
}, Ft = class extends Error {
  constructor(t, e) {
    super(t), this.name = "ListenerLeakError", this.stack = e;
  }
}, Ut = class extends Error {
  constructor(t, e) {
    super(t), this.name = "ListenerRefusalError", this.stack = e;
  }
}, pi = 0, be = class {
  constructor(t) {
    this.value = t;
    this.id = pi++;
  }
}, bi = 2, nt;
var S2 = class {
  constructor(t) {
    this._size = 0;
    this._options = t, this._leakageMon = this._options?.leakWarningThreshold ? new Ht(t?.onListenerError ?? Xe, this._options?.leakWarningThreshold ?? Er) : void 0, this._perfMon = this._options?._profName ? new Nt(this._options._profName) : void 0, this._deliveryQueue = this._options?.deliveryQueue;
  }
  dispose() {
    if (!this._disposed) {
      if (this._disposed = true, this._deliveryQueue?.current === this && this._deliveryQueue.reset(), this._listeners) {
        this._listeners = void 0, this._size = 0;
      }
      this._options?.onDidRemoveLastListener?.(), this._leakageMon?.dispose();
    }
  }
  get event() {
    return this._event ??= (t, e, r5) => {
      if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
        let c = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
        console.warn(c);
        let u = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], m2 = new Ut(`${c}. HINT: Stack shows most frequent listener (${u[1]}-times)`, u[0]);
        return (this._options?.onListenerError || Xe)(m2), A.None;
      }
      if (this._disposed) return A.None;
      e && (t = t.bind(e));
      let i = new be(t), s;
      this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (i.stack = Oe.create(), s = this._leakageMon.check(i.stack, this._size + 1)), this._listeners ? this._listeners instanceof be ? (this._deliveryQueue ??= new Wt(), this._listeners = [this._listeners, i]) : this._listeners.push(i) : (this._options?.onWillAddFirstListener?.(this), this._listeners = i, this._options?.onDidAddFirstListener?.(this)), this._size++;
      let l = J(() => {
        s?.(), this._removeListener(i);
      });
      if (r5 instanceof he ? r5.add(l) : Array.isArray(r5) && r5.push(l), nt) ;
      return l;
    }, this._event;
  }
  _removeListener(t) {
    if (this._options?.onWillRemoveListener?.(this), !this._listeners) return;
    if (this._size === 1) {
      this._listeners = void 0, this._options?.onDidRemoveLastListener?.(this), this._size = 0;
      return;
    }
    let e = this._listeners, r5 = e.indexOf(t);
    if (r5 === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
    this._size--, e[r5] = void 0;
    let i = this._deliveryQueue.current === this;
    if (this._size * bi <= e.length) {
      let s = 0;
      for (let a = 0; a < e.length; a++) e[a] ? e[s++] = e[a] : i && (this._deliveryQueue.end--, s < this._deliveryQueue.i && this._deliveryQueue.i--);
      e.length = s;
    }
  }
  _deliver(t, e) {
    if (!t) return;
    let r5 = this._options?.onListenerError || Xe;
    if (!r5) {
      t.value(e);
      return;
    }
    try {
      t.value(e);
    } catch (i) {
      r5(i);
    }
  }
  _deliverQueue(t) {
    let e = t.current._listeners;
    for (; t.i < t.end; ) this._deliver(e[t.i++], t.value);
    t.reset();
  }
  fire(t) {
    if (this._deliveryQueue?.current && (this._deliverQueue(this._deliveryQueue), this._perfMon?.stop()), this._perfMon?.start(this._size), this._listeners) if (this._listeners instanceof be) this._deliver(this._listeners, t);
    else {
      let e = this._deliveryQueue;
      e.enqueue(this, t, this._listeners.length), this._deliverQueue(e);
    }
    this._perfMon?.stop();
  }
  hasListeners() {
    return this._size > 0;
  }
};
var Wt = class {
  constructor() {
    this.i = -1;
    this.end = 0;
  }
  enqueue(t, e, r5) {
    this.i = 0, this.end = r5, this.current = t, this.value = e;
  }
  reset() {
    this.i = this.end, this.current = void 0, this.value = void 0;
  }
};
var at = class extends A {
  constructor(e) {
    super();
    this._core = e;
    this._onBufferChange = this._register(new S2());
    this.onBufferChange = this._onBufferChange.event;
    this._normal = new De2(this._core.buffers.normal, "normal"), this._alternate = new De2(this._core.buffers.alt, "alternate"), this._core.buffers.onBufferActivate(() => this._onBufferChange.fire(this.active));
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
var lt = class {
  constructor(t) {
    this._core = t;
  }
  registerCsiHandler(t, e) {
    return this._core.registerCsiHandler(t, (r5) => e(r5.toArray()));
  }
  addCsiHandler(t, e) {
    return this.registerCsiHandler(t, e);
  }
  registerDcsHandler(t, e) {
    return this._core.registerDcsHandler(t, (r5, i) => e(r5, i.toArray()));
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
var ct = class {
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
var C2 = 3;
var k2 = Object.freeze(new te2()), ut = 0, Gt = 2, Z = class n7 {
  constructor(t, e, r5 = false) {
    this.isWrapped = r5;
    this._combined = {};
    this._extendedAttrs = {};
    this._data = new Uint32Array(t * C2);
    let i = e || G2.fromCharData([0, Ve, 1, 0]);
    for (let s = 0; s < t; ++s) this.setCell(s, i);
    this.length = t;
  }
  get(t) {
    let e = this._data[t * C2 + 0], r5 = e & 2097151;
    return [this._data[t * C2 + 1], e & 2097152 ? this._combined[t] : r5 ? $(r5) : "", e >> 22, e & 2097152 ? this._combined[t].charCodeAt(this._combined[t].length - 1) : r5];
  }
  set(t, e) {
    this._data[t * C2 + 1] = e[0], e[1].length > 1 ? (this._combined[t] = e[1], this._data[t * C2 + 0] = t | 2097152 | e[2] << 22) : this._data[t * C2 + 0] = e[1].charCodeAt(0) | e[2] << 22;
  }
  getWidth(t) {
    return this._data[t * C2 + 0] >> 22;
  }
  hasWidth(t) {
    return this._data[t * C2 + 0] & 12582912;
  }
  getFg(t) {
    return this._data[t * C2 + 1];
  }
  getBg(t) {
    return this._data[t * C2 + 2];
  }
  hasContent(t) {
    return this._data[t * C2 + 0] & 4194303;
  }
  getCodePoint(t) {
    let e = this._data[t * C2 + 0];
    return e & 2097152 ? this._combined[t].charCodeAt(this._combined[t].length - 1) : e & 2097151;
  }
  isCombined(t) {
    return this._data[t * C2 + 0] & 2097152;
  }
  getString(t) {
    let e = this._data[t * C2 + 0];
    return e & 2097152 ? this._combined[t] : e & 2097151 ? $(e & 2097151) : "";
  }
  isProtected(t) {
    return this._data[t * C2 + 2] & 536870912;
  }
  loadCell(t, e) {
    return ut = t * C2, e.content = this._data[ut + 0], e.fg = this._data[ut + 1], e.bg = this._data[ut + 2], e.content & 2097152 && (e.combinedData = this._combined[t]), e.bg & 268435456 && (e.extended = this._extendedAttrs[t]), e;
  }
  setCell(t, e) {
    e.content & 2097152 && (this._combined[t] = e.combinedData), e.bg & 268435456 && (this._extendedAttrs[t] = e.extended), this._data[t * C2 + 0] = e.content, this._data[t * C2 + 1] = e.fg, this._data[t * C2 + 2] = e.bg;
  }
  setCellFromCodepoint(t, e, r5, i) {
    i.bg & 268435456 && (this._extendedAttrs[t] = i.extended), this._data[t * C2 + 0] = e | r5 << 22, this._data[t * C2 + 1] = i.fg, this._data[t * C2 + 2] = i.bg;
  }
  addCodepointToCell(t, e, r5) {
    let i = this._data[t * C2 + 0];
    i & 2097152 ? this._combined[t] += $(e) : i & 2097151 ? (this._combined[t] = $(i & 2097151) + $(e), i &= -2097152, i |= 2097152) : i = e | 1 << 22, r5 && (i &= -12582913, i |= r5 << 22), this._data[t * C2 + 0] = i;
  }
  insertCells(t, e, r5) {
    if (t %= this.length, t && this.getWidth(t - 1) === 2 && this.setCellFromCodepoint(t - 1, 0, 1, r5), e < this.length - t) {
      let i = new G2();
      for (let s = this.length - t - e - 1; s >= 0; --s) this.setCell(t + e + s, this.loadCell(t + s, i));
      for (let s = 0; s < e; ++s) this.setCell(t + s, r5);
    } else for (let i = t; i < this.length; ++i) this.setCell(i, r5);
    this.getWidth(this.length - 1) === 2 && this.setCellFromCodepoint(this.length - 1, 0, 1, r5);
  }
  deleteCells(t, e, r5) {
    if (t %= this.length, e < this.length - t) {
      let i = new G2();
      for (let s = 0; s < this.length - t - e; ++s) this.setCell(t + s, this.loadCell(t + e + s, i));
      for (let s = this.length - e; s < this.length; ++s) this.setCell(s, r5);
    } else for (let i = t; i < this.length; ++i) this.setCell(i, r5);
    t && this.getWidth(t - 1) === 2 && this.setCellFromCodepoint(t - 1, 0, 1, r5), this.getWidth(t) === 0 && !this.hasContent(t) && this.setCellFromCodepoint(t, 0, 1, r5);
  }
  replaceCells(t, e, r5, i = false) {
    if (i) {
      for (t && this.getWidth(t - 1) === 2 && !this.isProtected(t - 1) && this.setCellFromCodepoint(t - 1, 0, 1, r5), e < this.length && this.getWidth(e - 1) === 2 && !this.isProtected(e) && this.setCellFromCodepoint(e, 0, 1, r5); t < e && t < this.length; ) this.isProtected(t) || this.setCell(t, r5), t++;
      return;
    }
    for (t && this.getWidth(t - 1) === 2 && this.setCellFromCodepoint(t - 1, 0, 1, r5), e < this.length && this.getWidth(e - 1) === 2 && this.setCellFromCodepoint(e, 0, 1, r5); t < e && t < this.length; ) this.setCell(t++, r5);
  }
  resize(t, e) {
    if (t === this.length) return this._data.length * 4 * Gt < this._data.buffer.byteLength;
    let r5 = t * C2;
    if (t > this.length) {
      if (this._data.buffer.byteLength >= r5 * 4) this._data = new Uint32Array(this._data.buffer, 0, r5);
      else {
        let i = new Uint32Array(r5);
        i.set(this._data), this._data = i;
      }
      for (let i = this.length; i < t; ++i) this.setCell(i, e);
    } else {
      this._data = this._data.subarray(0, r5);
      let i = Object.keys(this._combined);
      for (let a = 0; a < i.length; a++) {
        let l = parseInt(i[a], 10);
        l >= t && delete this._combined[l];
      }
      let s = Object.keys(this._extendedAttrs);
      for (let a = 0; a < s.length; a++) {
        let l = parseInt(s[a], 10);
        l >= t && delete this._extendedAttrs[l];
      }
    }
    return this.length = t, r5 * 4 * Gt < this._data.buffer.byteLength;
  }
  cleanupMemory() {
    if (this._data.length * 4 * Gt < this._data.buffer.byteLength) {
      let t = new Uint32Array(this._data.length);
      return t.set(this._data), this._data = t, 1;
    }
    return 0;
  }
  fill(t, e = false) {
    if (e) {
      for (let r5 = 0; r5 < this.length; ++r5) this.isProtected(r5) || this.setCell(r5, t);
      return;
    }
    this._combined = {}, this._extendedAttrs = {};
    for (let r5 = 0; r5 < this.length; ++r5) this.setCell(r5, t);
  }
  copyFrom(t) {
    this.length !== t.length ? this._data = new Uint32Array(t._data) : this._data.set(t._data), this.length = t.length, this._combined = {};
    for (let e in t._combined) this._combined[e] = t._combined[e];
    this._extendedAttrs = {};
    for (let e in t._extendedAttrs) this._extendedAttrs[e] = t._extendedAttrs[e];
    this.isWrapped = t.isWrapped;
  }
  clone() {
    let t = new n7(0);
    t._data = new Uint32Array(this._data), t.length = this.length;
    for (let e in this._combined) t._combined[e] = this._combined[e];
    for (let e in this._extendedAttrs) t._extendedAttrs[e] = this._extendedAttrs[e];
    return t.isWrapped = this.isWrapped, t;
  }
  getTrimmedLength() {
    for (let t = this.length - 1; t >= 0; --t) if (this._data[t * C2 + 0] & 4194303) return t + (this._data[t * C2 + 0] >> 22);
    return 0;
  }
  getNoBgTrimmedLength() {
    for (let t = this.length - 1; t >= 0; --t) if (this._data[t * C2 + 0] & 4194303 || this._data[t * C2 + 2] & 50331648) return t + (this._data[t * C2 + 0] >> 22);
    return 0;
  }
  copyCellsFrom(t, e, r5, i, s) {
    let a = t._data;
    if (s) for (let c = i - 1; c >= 0; c--) {
      for (let u = 0; u < C2; u++) this._data[(r5 + c) * C2 + u] = a[(e + c) * C2 + u];
      a[(e + c) * C2 + 2] & 268435456 && (this._extendedAttrs[r5 + c] = t._extendedAttrs[e + c]);
    }
    else for (let c = 0; c < i; c++) {
      for (let u = 0; u < C2; u++) this._data[(r5 + c) * C2 + u] = a[(e + c) * C2 + u];
      a[(e + c) * C2 + 2] & 268435456 && (this._extendedAttrs[r5 + c] = t._extendedAttrs[e + c]);
    }
    let l = Object.keys(t._combined);
    for (let c = 0; c < l.length; c++) {
      let u = parseInt(l[c], 10);
      u >= e && (this._combined[u - e + r5] = t._combined[u]);
    }
  }
  translateToString(t, e, r5, i) {
    e = e ?? 0, r5 = r5 ?? this.length, t && (r5 = Math.min(r5, this.getTrimmedLength())), i && (i.length = 0);
    let s = "";
    for (; e < r5; ) {
      let a = this._data[e * C2 + 0], l = a & 2097151, c = a & 2097152 ? this._combined[e] : l ? $(l) : ze;
      if (s += c, i) for (let u = 0; u < c.length; ++u) i.push(e);
      e += a >> 22 || 1;
    }
    return i && i.push(e), s;
  }
};
var yr = "di$target", Vt = "di$dependencies", Kt = /* @__PURE__ */ new Map();
function Cr(n10) {
  return n10[Vt] || [];
}
function j(n10) {
  if (Kt.has(n10)) return Kt.get(n10);
  let t = function(e, r5, i) {
    if (arguments.length !== 3) throw new Error("@IServiceName-decorator can only be used to decorate a parameter");
    mi(t, e, i);
  };
  return t._id = n10, Kt.set(n10, t), t;
}
function mi(n10, t, e) {
  t[yr] === t ? t[Vt].push({ id: n10, index: e }) : (t[Vt] = [{ id: n10, index: e }], t[yr] = t);
}
var X = j("BufferService"), Dr = j("CoreMouseService"), dt = j("CoreService"), Ar = j("CharsetService"), Or = j("InstantiationService");
var ht = j("LogService"), Y = j("OptionsService"), Rr = j("OscLinkService"), wr = j("UnicodeService");
j("DecorationService");
var zt = class {
  constructor(...t) {
    this._entries = /* @__PURE__ */ new Map();
    for (let [e, r5] of t) this.set(e, r5);
  }
  set(t, e) {
    let r5 = this._entries.get(t);
    return this._entries.set(t, e), r5;
  }
  forEach(t) {
    for (let [e, r5] of this._entries.entries()) t(e, r5);
  }
  has(t) {
    return this._entries.has(t);
  }
  get(t) {
    return this._entries.get(t);
  }
}, ft = class {
  constructor() {
    this._services = new zt();
    this._services.set(Or, this);
  }
  setService(t, e) {
    this._services.set(t, e);
  }
  getService(t) {
    return this._services.get(t);
  }
  createInstance(t, ...e) {
    let r5 = Cr(t).sort((a, l) => a.index - l.index), i = [];
    for (let a of r5) {
      let l = this._services.get(a.id);
      if (!l) throw new Error(`[createInstance] ${t.name} depends on UNKNOWN service ${a.id._id}.`);
      i.push(l);
    }
    let s = r5.length > 0 ? r5[0].index : e.length;
    if (e.length !== s) throw new Error(`[createInstance] First service dependency of ${t.name} at position ${s + 1} conflicts with ${e.length} static arguments`);
    return new t(...e, ...i);
  }
};
var vi = { trace: 0, debug: 1, info: 2, warn: 3, error: 4, off: 5 }, gi = "xterm.js: ", _e = class extends A {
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
    this._logLevel = vi[this._optionsService.rawOptions.logLevel];
  }
  _evalLazyOptionalParams(e) {
    for (let r5 = 0; r5 < e.length; r5++) typeof e[r5] == "function" && (e[r5] = e[r5]());
  }
  _log(e, r5, i) {
    this._evalLazyOptionalParams(i), e.call(console, (this._optionsService.options.logger ? "" : gi) + r5, ...i);
  }
  trace(e, ...r5) {
    this._logLevel <= 0 && this._log(this._optionsService.options.logger?.trace.bind(this._optionsService.options.logger) ?? console.log, e, r5);
  }
  debug(e, ...r5) {
    this._logLevel <= 1 && this._log(this._optionsService.options.logger?.debug.bind(this._optionsService.options.logger) ?? console.log, e, r5);
  }
  info(e, ...r5) {
    this._logLevel <= 2 && this._log(this._optionsService.options.logger?.info.bind(this._optionsService.options.logger) ?? console.info, e, r5);
  }
  warn(e, ...r5) {
    this._logLevel <= 3 && this._log(this._optionsService.options.logger?.warn.bind(this._optionsService.options.logger) ?? console.warn, e, r5);
  }
  error(e, ...r5) {
    this._logLevel <= 4 && this._log(this._optionsService.options.logger?.error.bind(this._optionsService.options.logger) ?? console.error, e, r5);
  }
};
_e = K([F(0, Y)], _e);
var we = class extends A {
  constructor(e) {
    super();
    this._maxLength = e;
    this.onDeleteEmitter = this._register(new S2());
    this.onDelete = this.onDeleteEmitter.event;
    this.onInsertEmitter = this._register(new S2());
    this.onInsert = this.onInsertEmitter.event;
    this.onTrimEmitter = this._register(new S2());
    this.onTrim = this.onTrimEmitter.event;
    this._array = new Array(this._maxLength), this._startIndex = 0, this._length = 0;
  }
  get maxLength() {
    return this._maxLength;
  }
  set maxLength(e) {
    if (this._maxLength === e) return;
    let r5 = new Array(e);
    for (let i = 0; i < Math.min(e, this.length); i++) r5[i] = this._array[this._getCyclicIndex(i)];
    this._array = r5, this._maxLength = e, this._startIndex = 0;
  }
  get length() {
    return this._length;
  }
  set length(e) {
    if (e > this._length) for (let r5 = this._length; r5 < e; r5++) this._array[r5] = void 0;
    this._length = e;
  }
  get(e) {
    return this._array[this._getCyclicIndex(e)];
  }
  set(e, r5) {
    this._array[this._getCyclicIndex(e)] = r5;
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
  splice(e, r5, ...i) {
    if (r5) {
      for (let s = e; s < this._length - r5; s++) this._array[this._getCyclicIndex(s)] = this._array[this._getCyclicIndex(s + r5)];
      this._length -= r5, this.onDeleteEmitter.fire({ index: e, amount: r5 });
    }
    for (let s = this._length - 1; s >= e; s--) this._array[this._getCyclicIndex(s + i.length)] = this._array[this._getCyclicIndex(s)];
    for (let s = 0; s < i.length; s++) this._array[this._getCyclicIndex(e + s)] = i[s];
    if (i.length && this.onInsertEmitter.fire({ index: e, amount: i.length }), this._length + i.length > this._maxLength) {
      let s = this._length + i.length - this._maxLength;
      this._startIndex += s, this._length = this._maxLength, this.onTrimEmitter.fire(s);
    } else this._length += i.length;
  }
  trimStart(e) {
    e > this._length && (e = this._length), this._startIndex += e, this._length -= e, this.onTrimEmitter.fire(e);
  }
  shiftElements(e, r5, i) {
    if (!(r5 <= 0)) {
      if (e < 0 || e >= this._length) throw new Error("start argument out of range");
      if (e + i < 0) throw new Error("Cannot shift elements in list beyond index 0");
      if (i > 0) {
        for (let a = r5 - 1; a >= 0; a--) this.set(e + a + i, this.get(e + a));
        let s = e + r5 + i - this._length;
        if (s > 0) for (this._length += s; this._length > this._maxLength; ) this._length--, this._startIndex++, this.onTrimEmitter.fire(1);
      } else for (let s = 0; s < r5; s++) this.set(e + s + i, this.get(e + s));
    }
  }
  _getCyclicIndex(e) {
    return (this._startIndex + e) % this._maxLength;
  }
};
var pt = typeof process < "u" && "title" in process, bt = pt ? "node" : navigator.userAgent, qt = pt ? "node" : navigator.platform;
bt.includes("Firefox");
bt.includes("Edge");
var kr = ["Macintosh", "MacIntel", "MacPPC", "Mac68K"].includes(qt);
qt.indexOf("Linux") >= 0;
var _t = class {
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
    let e = 0, r5 = 0, i = t.timeRemaining(), s = 0;
    for (; this._i < this._tasks.length; ) {
      if (e = performance.now(), this._tasks[this._i]() || this._i++, e = Math.max(1, performance.now() - e), r5 = Math.max(e, r5), s = t.timeRemaining(), r5 * 1.5 > s) {
        i - e < -20 && console.warn(`task queue exceeded allotted deadline by ${Math.abs(Math.round(i - e))}ms`), this._start();
        return;
      }
      i = s;
    }
    this.clear();
  }
}, $t = class extends _t {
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
}, jt = class extends _t {
  _requestCallback(t) {
    return requestIdleCallback(t);
  }
  _cancelCallback(t) {
    cancelIdleCallback(t);
  }
}, Br = !pt && "requestIdleCallback" in window ? jt : $t;
function Lr(n10, t, e, r5, i, s) {
  let a = [];
  for (let l = 0; l < n10.length - 1; l++) {
    let c = l, u = n10.get(++c);
    if (!u.isWrapped) continue;
    let m2 = [n10.get(l)];
    for (; c < n10.length && u.isWrapped; ) m2.push(u), u = n10.get(++c);
    if (!s && r5 >= l && r5 < c) {
      l += m2.length - 1;
      continue;
    }
    let o = 0, h = me(m2, o, t), x = 1, v2 = 0;
    for (; x < m2.length; ) {
      let d = me(m2, x, t), R = d - v2, w2 = e - h, L = Math.min(R, w2);
      m2[o].copyCellsFrom(m2[x], v2, h, L, false), h += L, h === e && (o++, h = 0), v2 += L, v2 === d && (x++, v2 = 0), h === 0 && o !== 0 && m2[o - 1].getWidth(e - 1) === 2 && (m2[o].copyCellsFrom(m2[o - 1], e - 1, h++, 1, false), m2[o - 1].setCell(e - 1, i));
    }
    m2[o].replaceCells(h, e, i);
    let _2 = 0;
    for (let d = m2.length - 1; d > 0 && (d > o || m2[d].getTrimmedLength() === 0); d--) _2++;
    _2 > 0 && (a.push(l + m2.length - _2), a.push(_2)), l += m2.length - 1;
  }
  return a;
}
function Mr(n10, t) {
  let e = [], r5 = 0, i = t[r5], s = 0;
  for (let a = 0; a < n10.length; a++) if (i === a) {
    let l = t[++r5];
    n10.onDeleteEmitter.fire({ index: a - s, amount: l }), a += l - 1, s += l, i = t[++r5];
  } else e.push(a);
  return { layout: e, countRemoved: s };
}
function Nr(n10, t) {
  let e = [];
  for (let r5 = 0; r5 < t.length; r5++) e.push(n10.get(t[r5]));
  for (let r5 = 0; r5 < e.length; r5++) n10.set(r5, e[r5]);
  n10.length = t.length;
}
function Hr(n10, t, e) {
  let r5 = [], i = n10.map((c, u) => me(n10, u, t)).reduce((c, u) => c + u), s = 0, a = 0, l = 0;
  for (; l < i; ) {
    if (i - l < e) {
      r5.push(i - l);
      break;
    }
    s += e;
    let c = me(n10, a, t);
    s > c && (s -= c, a++);
    let u = n10[a].getWidth(s - 1) === 2;
    u && s--;
    let m2 = u ? e - 1 : e;
    r5.push(m2), l += m2;
  }
  return r5;
}
function me(n10, t, e) {
  if (t === n10.length - 1) return n10[t].getTrimmedLength();
  let r5 = !n10[t].hasContent(e - 1) && n10[t].getWidth(e - 1) === 1, i = n10[t + 1].getWidth(0) === 2;
  return r5 && i ? e - 1 : e;
}
var vt = class vt2 {
  constructor(t) {
    this.line = t;
    this.isDisposed = false;
    this._disposables = [];
    this._id = vt2._nextId++;
    this._onDispose = this.register(new S2());
    this.onDispose = this._onDispose.event;
  }
  get id() {
    return this._id;
  }
  dispose() {
    this.isDisposed || (this.isDisposed = true, this.line = -1, this._onDispose.fire(), it(this._disposables), this._disposables.length = 0);
  }
  register(t) {
    return this._disposables.push(t), t;
  }
};
vt._nextId = 1;
var mt = vt;
var B = {}, ee = B.B;
B[0] = { "`": "◆", a: "▒", b: "␉", c: "␌", d: "␍", e: "␊", f: "°", g: "±", h: "␤", i: "␋", j: "┘", k: "┐", l: "┌", m: "└", n: "┼", o: "⎺", p: "⎻", q: "─", r: "⎼", s: "⎽", t: "├", u: "┤", v: "┴", w: "┬", x: "│", y: "≤", z: "≥", "{": "π", "|": "≠", "}": "£", "~": "·" };
B.A = { "#": "£" };
B.B = void 0;
B[4] = { "#": "£", "@": "¾", "[": "ij", "\\": "½", "]": "|", "{": "¨", "|": "f", "}": "¼", "~": "´" };
B.C = B[5] = { "[": "Ä", "\\": "Ö", "]": "Å", "^": "Ü", "`": "é", "{": "ä", "|": "ö", "}": "å", "~": "ü" };
B.R = { "#": "£", "@": "à", "[": "°", "\\": "ç", "]": "§", "{": "é", "|": "ù", "}": "è", "~": "¨" };
B.Q = { "@": "à", "[": "â", "\\": "ç", "]": "ê", "^": "î", "`": "ô", "{": "é", "|": "ù", "}": "è", "~": "û" };
B.K = { "@": "§", "[": "Ä", "\\": "Ö", "]": "Ü", "{": "ä", "|": "ö", "}": "ü", "~": "ß" };
B.Y = { "#": "£", "@": "§", "[": "°", "\\": "ç", "]": "é", "`": "ù", "{": "à", "|": "ò", "}": "è", "~": "ì" };
B.E = B[6] = { "@": "Ä", "[": "Æ", "\\": "Ø", "]": "Å", "^": "Ü", "`": "ä", "{": "æ", "|": "ø", "}": "å", "~": "ü" };
B.Z = { "#": "£", "@": "§", "[": "¡", "\\": "Ñ", "]": "¿", "{": "°", "|": "ñ", "}": "ç" };
B.H = B[7] = { "@": "É", "[": "Ä", "\\": "Ö", "]": "Å", "^": "Ü", "`": "é", "{": "ä", "|": "ö", "}": "å", "~": "ü" };
B["="] = { "#": "ù", "@": "à", "[": "é", "\\": "ç", "]": "ê", "^": "î", _: "è", "`": "ô", "{": "ä", "|": "ö", "}": "ü", "~": "û" };
var Fr = 4294967295, Pe = class {
  constructor(t, e, r5) {
    this._hasScrollback = t;
    this._optionsService = e;
    this._bufferService = r5;
    this.ydisp = 0;
    this.ybase = 0;
    this.y = 0;
    this.x = 0;
    this.tabs = {};
    this.savedY = 0;
    this.savedX = 0;
    this.savedCurAttrData = k2.clone();
    this.savedCharset = ee;
    this.markers = [];
    this._nullCell = G2.fromCharData([0, Ve, 1, 0]);
    this._whitespaceCell = G2.fromCharData([0, ze, 1, 32]);
    this._isClearing = false;
    this._memoryCleanupQueue = new Br();
    this._memoryCleanupPosition = 0;
    this._cols = this._bufferService.cols, this._rows = this._bufferService.rows, this.lines = new we(this._getCorrectBufferLength(this._rows)), this.scrollTop = 0, this.scrollBottom = this._rows - 1, this.setupTabStops();
  }
  getNullCell(t) {
    return t ? (this._nullCell.fg = t.fg, this._nullCell.bg = t.bg, this._nullCell.extended = t.extended) : (this._nullCell.fg = 0, this._nullCell.bg = 0, this._nullCell.extended = new re()), this._nullCell;
  }
  getWhitespaceCell(t) {
    return t ? (this._whitespaceCell.fg = t.fg, this._whitespaceCell.bg = t.bg, this._whitespaceCell.extended = t.extended) : (this._whitespaceCell.fg = 0, this._whitespaceCell.bg = 0, this._whitespaceCell.extended = new re()), this._whitespaceCell;
  }
  getBlankLine(t, e) {
    return new Z(this._bufferService.cols, this.getNullCell(t), e);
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
    return e > Fr ? Fr : e;
  }
  fillViewportRows(t) {
    if (this.lines.length === 0) {
      t === void 0 && (t = k2);
      let e = this._rows;
      for (; e--; ) this.lines.push(this.getBlankLine(t));
    }
  }
  clear() {
    this.ydisp = 0, this.ybase = 0, this.y = 0, this.x = 0, this.lines = new we(this._getCorrectBufferLength(this._rows)), this.scrollTop = 0, this.scrollBottom = this._rows - 1, this.setupTabStops();
  }
  resize(t, e) {
    let r5 = this.getNullCell(k2), i = 0, s = this._getCorrectBufferLength(e);
    if (s > this.lines.maxLength && (this.lines.maxLength = s), this.lines.length > 0) {
      if (this._cols < t) for (let l = 0; l < this.lines.length; l++) i += +this.lines.get(l).resize(t, r5);
      let a = 0;
      if (this._rows < e) for (let l = this._rows; l < e; l++) this.lines.length < e + this.ybase && (this._optionsService.rawOptions.windowsMode || this._optionsService.rawOptions.windowsPty.backend !== void 0 || this._optionsService.rawOptions.windowsPty.buildNumber !== void 0 ? this.lines.push(new Z(t, r5)) : this.ybase > 0 && this.lines.length <= this.ybase + this.y + a + 1 ? (this.ybase--, a++, this.ydisp > 0 && this.ydisp--) : this.lines.push(new Z(t, r5)));
      else for (let l = this._rows; l > e; l--) this.lines.length > e + this.ybase && (this.lines.length > this.ybase + this.y + 1 ? this.lines.pop() : (this.ybase++, this.ydisp++));
      if (s < this.lines.maxLength) {
        let l = this.lines.length - s;
        l > 0 && (this.lines.trimStart(l), this.ybase = Math.max(this.ybase - l, 0), this.ydisp = Math.max(this.ydisp - l, 0), this.savedY = Math.max(this.savedY - l, 0)), this.lines.maxLength = s;
      }
      this.x = Math.min(this.x, t - 1), this.y = Math.min(this.y, e - 1), a && (this.y += a), this.savedX = Math.min(this.savedX, t - 1), this.scrollTop = 0;
    }
    if (this.scrollBottom = e - 1, this._isReflowEnabled && (this._reflow(t, e), this._cols > t)) for (let a = 0; a < this.lines.length; a++) i += +this.lines.get(a).resize(t, r5);
    this._cols = t, this._rows = e, this._memoryCleanupQueue.clear(), i > 0.1 * this.lines.length && (this._memoryCleanupPosition = 0, this._memoryCleanupQueue.enqueue(() => this._batchedMemoryCleanup()));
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
    let r5 = this._optionsService.rawOptions.reflowCursorLine, i = Lr(this.lines, this._cols, t, this.ybase + this.y, this.getNullCell(k2), r5);
    if (i.length > 0) {
      let s = Mr(this.lines, i);
      Nr(this.lines, s.layout), this._reflowLargerAdjustViewport(t, e, s.countRemoved);
    }
  }
  _reflowLargerAdjustViewport(t, e, r5) {
    let i = this.getNullCell(k2), s = r5;
    for (; s-- > 0; ) this.ybase === 0 ? (this.y > 0 && this.y--, this.lines.length < e && this.lines.push(new Z(t, i))) : (this.ydisp === this.ybase && this.ydisp--, this.ybase--);
    this.savedY = Math.max(this.savedY - r5, 0);
  }
  _reflowSmaller(t, e) {
    let r5 = this._optionsService.rawOptions.reflowCursorLine, i = this.getNullCell(k2), s = [], a = 0;
    for (let l = this.lines.length - 1; l >= 0; l--) {
      let c = this.lines.get(l);
      if (!c || !c.isWrapped && c.getTrimmedLength() <= t) continue;
      let u = [c];
      for (; c.isWrapped && l > 0; ) c = this.lines.get(--l), u.unshift(c);
      if (!r5) {
        let g2 = this.ybase + this.y;
        if (g2 >= l && g2 < l + u.length) continue;
      }
      let m2 = u[u.length - 1].getTrimmedLength(), o = Hr(u, this._cols, t), h = o.length - u.length, x;
      this.ybase === 0 && this.y !== this.lines.length - 1 ? x = Math.max(0, this.y - this.lines.maxLength + h) : x = Math.max(0, this.lines.length - this.lines.maxLength + h);
      let v2 = [];
      for (let g2 = 0; g2 < h; g2++) {
        let D2 = this.getBlankLine(k2, true);
        v2.push(D2);
      }
      v2.length > 0 && (s.push({ start: l + u.length + a, newLines: v2 }), a += v2.length), u.push(...v2);
      let _2 = o.length - 1, d = o[_2];
      d === 0 && (_2--, d = o[_2]);
      let R = u.length - h - 1, w2 = m2;
      for (; R >= 0; ) {
        let g2 = Math.min(w2, d);
        if (u[_2] === void 0) break;
        if (u[_2].copyCellsFrom(u[R], w2 - g2, d - g2, g2, true), d -= g2, d === 0 && (_2--, d = o[_2]), w2 -= g2, w2 === 0) {
          R--;
          let D2 = Math.max(R, 0);
          w2 = me(u, D2, this._cols);
        }
      }
      for (let g2 = 0; g2 < u.length; g2++) o[g2] < t && u[g2].setCell(o[g2], i);
      let L = h - x;
      for (; L-- > 0; ) this.ybase === 0 ? this.y < e - 1 ? (this.y++, this.lines.pop()) : (this.ybase++, this.ydisp++) : this.ybase < Math.min(this.lines.maxLength, this.lines.length + a) - e && (this.ybase === this.ydisp && this.ydisp++, this.ybase++);
      this.savedY = Math.min(this.savedY + h, this.ybase + e - 1);
    }
    if (s.length > 0) {
      let l = [], c = [];
      for (let d = 0; d < this.lines.length; d++) c.push(this.lines.get(d));
      let u = this.lines.length, m2 = u - 1, o = 0, h = s[o];
      this.lines.length = Math.min(this.lines.maxLength, this.lines.length + a);
      let x = 0;
      for (let d = Math.min(this.lines.maxLength - 1, u + a - 1); d >= 0; d--) if (h && h.start > m2 + x) {
        for (let R = h.newLines.length - 1; R >= 0; R--) this.lines.set(d--, h.newLines[R]);
        d++, l.push({ index: m2 + 1, amount: h.newLines.length }), x += h.newLines.length, h = s[++o];
      } else this.lines.set(d, c[m2--]);
      let v2 = 0;
      for (let d = l.length - 1; d >= 0; d--) l[d].index += v2, this.lines.onInsertEmitter.fire(l[d]), v2 += l[d].amount;
      let _2 = Math.max(0, u + a - this.lines.maxLength);
      _2 > 0 && this.lines.onTrimEmitter.fire(_2);
    }
  }
  translateBufferLineToString(t, e, r5 = 0, i) {
    let s = this.lines.get(t);
    return s ? s.translateToString(e, r5, i) : "";
  }
  getWrappedRangeForLine(t) {
    let e = t, r5 = t;
    for (; e > 0 && this.lines.get(e).isWrapped; ) e--;
    for (; r5 + 1 < this.lines.length && this.lines.get(r5 + 1).isWrapped; ) r5++;
    return { first: e, last: r5 };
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
    let e = new mt(t);
    return this.markers.push(e), e.register(this.lines.onTrim((r5) => {
      e.line -= r5, e.line < 0 && e.dispose();
    })), e.register(this.lines.onInsert((r5) => {
      e.line >= r5.index && (e.line += r5.amount);
    })), e.register(this.lines.onDelete((r5) => {
      e.line >= r5.index && e.line < r5.index + r5.amount && e.dispose(), e.line > r5.index && (e.line -= r5.amount);
    })), e.register(e.onDispose(() => this._removeMarker(e))), e;
  }
  _removeMarker(t) {
    this._isClearing || this.markers.splice(this.markers.indexOf(t), 1);
  }
};
var gt = class extends A {
  constructor(e, r5) {
    super();
    this._optionsService = e;
    this._bufferService = r5;
    this._onBufferActivate = this._register(new S2());
    this.onBufferActivate = this._onBufferActivate.event;
    this.reset(), this._register(this._optionsService.onSpecificOptionChange("scrollback", () => this.resize(this._bufferService.cols, this._bufferService.rows))), this._register(this._optionsService.onSpecificOptionChange("tabStopWidth", () => this.setupTabStops()));
  }
  reset() {
    this._normal = new Pe(true, this._optionsService, this._bufferService), this._normal.fillViewportRows(), this._alt = new Pe(false, this._optionsService, this._bufferService), this._activeBuffer = this._normal, this._onBufferActivate.fire({ activeBuffer: this._normal, inactiveBuffer: this._alt }), this.setupTabStops();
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
  resize(e, r5) {
    this._normal.resize(e, r5), this._alt.resize(e, r5), this.setupTabStops(e);
  }
  setupTabStops(e) {
    this._normal.setupTabStops(e), this._alt.setupTabStops(e);
  }
};
var Yt = 2, Qt = 1, ve = class extends A {
  constructor(e) {
    super();
    this.isUserScrolling = false;
    this._onResize = this._register(new S2());
    this.onResize = this._onResize.event;
    this._onScroll = this._register(new S2());
    this.onScroll = this._onScroll.event;
    this.cols = Math.max(e.rawOptions.cols || 0, Yt), this.rows = Math.max(e.rawOptions.rows || 0, Qt), this.buffers = this._register(new gt(e, this)), this._register(this.buffers.onBufferActivate((r5) => {
      this._onScroll.fire(r5.activeBuffer.ydisp);
    }));
  }
  get buffer() {
    return this.buffers.active;
  }
  resize(e, r5) {
    let i = this.cols !== e, s = this.rows !== r5;
    this.cols = e, this.rows = r5, this.buffers.resize(e, r5), this._onResize.fire({ cols: e, rows: r5, colsChanged: i, rowsChanged: s });
  }
  reset() {
    this.buffers.reset(), this.isUserScrolling = false;
  }
  scroll(e, r5 = false) {
    let i = this.buffer, s;
    s = this._cachedBlankLine, (!s || s.length !== this.cols || s.getFg(0) !== e.fg || s.getBg(0) !== e.bg) && (s = i.getBlankLine(e, r5), this._cachedBlankLine = s), s.isWrapped = r5;
    let a = i.ybase + i.scrollTop, l = i.ybase + i.scrollBottom;
    if (i.scrollTop === 0) {
      let c = i.lines.isFull;
      l === i.lines.length - 1 ? c ? i.lines.recycle().copyFrom(s) : i.lines.push(s.clone()) : i.lines.splice(l + 1, 0, s.clone()), c ? this.isUserScrolling && (i.ydisp = Math.max(i.ydisp - 1, 0)) : (i.ybase++, this.isUserScrolling || i.ydisp++);
    } else {
      let c = l - a + 1;
      i.lines.shiftElements(a + 1, c - 1, -1), i.lines.set(l, s.clone());
    }
    this.isUserScrolling || (i.ydisp = i.ybase), this._onScroll.fire(i.ydisp);
  }
  scrollLines(e, r5) {
    let i = this.buffer;
    if (e < 0) {
      if (i.ydisp === 0) return;
      this.isUserScrolling = true;
    } else e + i.ydisp >= i.ybase && (this.isUserScrolling = false);
    let s = i.ydisp;
    i.ydisp = Math.max(Math.min(i.ydisp + e, i.ybase), 0), s !== i.ydisp && (r5 || this._onScroll.fire(i.ydisp));
  }
};
ve = K([F(0, Y)], ve);
var ge = { cols: 80, rows: 24, cursorBlink: false, cursorStyle: "block", cursorWidth: 1, cursorInactiveStyle: "outline", customGlyphs: true, drawBoldTextInBrightColors: true, documentOverride: null, fastScrollModifier: "alt", fastScrollSensitivity: 5, fontFamily: "monospace", fontSize: 15, fontWeight: "normal", fontWeightBold: "bold", ignoreBracketedPasteMode: false, lineHeight: 1, letterSpacing: 0, linkHandler: null, logLevel: "info", logger: null, scrollback: 1e3, scrollOnEraseInDisplay: false, scrollOnUserInput: true, scrollSensitivity: 1, screenReaderMode: false, smoothScrollDuration: 0, macOptionIsMeta: false, macOptionClickForcesSelection: false, minimumContrastRatio: 1, disableStdin: false, allowProposedApi: false, allowTransparency: false, tabStopWidth: 8, theme: {}, reflowCursorLine: false, rescaleOverlappingGlyphs: false, rightClickSelectsWord: kr, windowOptions: {}, windowsMode: false, windowsPty: {}, wordSeparator: " ()[]{}',\"`", altClickMovesCursor: true, convertEol: false, termName: "xterm", cancelEvents: false, overviewRuler: {} }, Ti = ["normal", "bold", "100", "200", "300", "400", "500", "600", "700", "800", "900"], It = class extends A {
  constructor(e) {
    super();
    this._onOptionChange = this._register(new S2());
    this.onOptionChange = this._onOptionChange.event;
    let r5 = { ...ge };
    for (let i in e) if (i in r5) try {
      let s = e[i];
      r5[i] = this._sanitizeAndValidateOption(i, s);
    } catch (s) {
      console.error(s);
    }
    this.rawOptions = r5, this.options = { ...r5 }, this._setupOptions(), this._register(J(() => {
      this.rawOptions.linkHandler = null, this.rawOptions.documentOverride = null;
    }));
  }
  onSpecificOptionChange(e, r5) {
    return this.onOptionChange((i) => {
      i === e && r5(this.rawOptions[e]);
    });
  }
  onMultipleOptionChange(e, r5) {
    return this.onOptionChange((i) => {
      e.indexOf(i) !== -1 && r5();
    });
  }
  _setupOptions() {
    let e = (i) => {
      if (!(i in ge)) throw new Error(`No option with key "${i}"`);
      return this.rawOptions[i];
    }, r5 = (i, s) => {
      if (!(i in ge)) throw new Error(`No option with key "${i}"`);
      s = this._sanitizeAndValidateOption(i, s), this.rawOptions[i] !== s && (this.rawOptions[i] = s, this._onOptionChange.fire(i));
    };
    for (let i in this.rawOptions) {
      let s = { get: e.bind(this, i), set: r5.bind(this, i) };
      Object.defineProperty(this.options, i, s);
    }
  }
  _sanitizeAndValidateOption(e, r5) {
    switch (e) {
      case "cursorStyle":
        if (r5 || (r5 = ge[e]), !Si(r5)) throw new Error(`"${r5}" is not a valid value for ${e}`);
        break;
      case "wordSeparator":
        r5 || (r5 = ge[e]);
        break;
      case "fontWeight":
      case "fontWeightBold":
        if (typeof r5 == "number" && 1 <= r5 && r5 <= 1e3) break;
        r5 = Ti.includes(r5) ? r5 : ge[e];
        break;
      case "cursorWidth":
        r5 = Math.floor(r5);
      case "lineHeight":
      case "tabStopWidth":
        if (r5 < 1) throw new Error(`${e} cannot be less than 1, value: ${r5}`);
        break;
      case "minimumContrastRatio":
        r5 = Math.max(1, Math.min(21, Math.round(r5 * 10) / 10));
        break;
      case "scrollback":
        if (r5 = Math.min(r5, 4294967295), r5 < 0) throw new Error(`${e} cannot be less than 0, value: ${r5}`);
        break;
      case "fastScrollSensitivity":
      case "scrollSensitivity":
        if (r5 <= 0) throw new Error(`${e} cannot be less than or equal to 0, value: ${r5}`);
        break;
      case "rows":
      case "cols":
        if (!r5 && r5 !== 0) throw new Error(`${e} must be numeric, value: ${r5}`);
        break;
      case "windowsPty":
        r5 = r5 ?? {};
        break;
    }
    return r5;
  }
};
function Si(n10) {
  return n10 === "block" || n10 === "underline" || n10 === "bar";
}
function Ie(n10, t = 5) {
  if (typeof n10 != "object") return n10;
  let e = Array.isArray(n10) ? [] : {};
  for (let r5 in n10) e[r5] = t <= 1 ? n10[r5] : n10[r5] && Ie(n10[r5], t - 1);
  return e;
}
var Ur = Object.freeze({ insertMode: false }), Wr = Object.freeze({ applicationCursorKeys: false, applicationKeypad: false, bracketedPasteMode: false, cursorBlink: void 0, cursorStyle: void 0, origin: false, reverseWraparound: false, sendFocus: false, synchronizedOutput: false, wraparound: true }), xe = class extends A {
  constructor(e, r5, i) {
    super();
    this._bufferService = e;
    this._logService = r5;
    this._optionsService = i;
    this.isCursorInitialized = false;
    this.isCursorHidden = false;
    this._onData = this._register(new S2());
    this.onData = this._onData.event;
    this._onUserInput = this._register(new S2());
    this.onUserInput = this._onUserInput.event;
    this._onBinary = this._register(new S2());
    this.onBinary = this._onBinary.event;
    this._onRequestScrollToBottom = this._register(new S2());
    this.onRequestScrollToBottom = this._onRequestScrollToBottom.event;
    this.modes = Ie(Ur), this.decPrivateModes = Ie(Wr);
  }
  reset() {
    this.modes = Ie(Ur), this.decPrivateModes = Ie(Wr);
  }
  triggerDataEvent(e, r5 = false) {
    if (this._optionsService.rawOptions.disableStdin) return;
    let i = this._bufferService.buffer;
    r5 && this._optionsService.rawOptions.scrollOnUserInput && i.ybase !== i.ydisp && this._onRequestScrollToBottom.fire(), r5 && this._onUserInput.fire(), this._logService.debug(`sending data "${e}"`), this._logService.trace("sending data (codes)", () => e.split("").map((s) => s.charCodeAt(0))), this._onData.fire(e);
  }
  triggerBinaryEvent(e) {
    this._optionsService.rawOptions.disableStdin || (this._logService.debug(`sending binary "${e}"`), this._logService.trace("sending binary (codes)", () => e.split("").map((r5) => r5.charCodeAt(0))), this._onBinary.fire(e));
  }
};
xe = K([F(0, X), F(1, ht), F(2, Y)], xe);
var Gr = { NONE: { events: 0, restrict: () => false }, X10: { events: 1, restrict: (n10) => n10.button === 4 || n10.action !== 1 ? false : (n10.ctrl = false, n10.alt = false, n10.shift = false, true) }, VT200: { events: 19, restrict: (n10) => n10.action !== 32 }, DRAG: { events: 23, restrict: (n10) => !(n10.action === 32 && n10.button === 3) }, ANY: { events: 31, restrict: (n10) => true } };
function Jt(n10, t) {
  let e = (n10.ctrl ? 16 : 0) | (n10.shift ? 4 : 0) | (n10.alt ? 8 : 0);
  return n10.button === 4 ? (e |= 64, e |= n10.action) : (e |= n10.button & 3, n10.button & 4 && (e |= 64), n10.button & 8 && (e |= 128), n10.action === 32 ? e |= 32 : n10.action === 0 && !t && (e |= 3)), e;
}
var Zt = String.fromCharCode, Kr = { DEFAULT: (n10) => {
  let t = [Jt(n10, false) + 32, n10.col + 32, n10.row + 32];
  return t[0] > 255 || t[1] > 255 || t[2] > 255 ? "" : `\x1B[M${Zt(t[0])}${Zt(t[1])}${Zt(t[2])}`;
}, SGR: (n10) => {
  let t = n10.action === 0 && n10.button !== 4 ? "m" : "M";
  return `\x1B[<${Jt(n10, true)};${n10.col};${n10.row}${t}`;
}, SGR_PIXELS: (n10) => {
  let t = n10.action === 0 && n10.button !== 4 ? "m" : "M";
  return `\x1B[<${Jt(n10, true)};${n10.x};${n10.y}${t}`;
} }, Te = class extends A {
  constructor(e, r5, i) {
    super();
    this._bufferService = e;
    this._coreService = r5;
    this._optionsService = i;
    this._protocols = {};
    this._encodings = {};
    this._activeProtocol = "";
    this._activeEncoding = "";
    this._lastEvent = null;
    this._wheelPartialScroll = 0;
    this._onProtocolChange = this._register(new S2());
    this.onProtocolChange = this._onProtocolChange.event;
    for (let s of Object.keys(Gr)) this.addProtocol(s, Gr[s]);
    for (let s of Object.keys(Kr)) this.addEncoding(s, Kr[s]);
    this.reset();
  }
  addProtocol(e, r5) {
    this._protocols[e] = r5;
  }
  addEncoding(e, r5) {
    this._encodings[e] = r5;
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
  consumeWheelEvent(e, r5, i) {
    if (e.deltaY === 0 || e.shiftKey || r5 === void 0 || i === void 0) return 0;
    let s = r5 / i, a = this._applyScrollModifier(e.deltaY, e);
    return e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? (a /= s + 0, Math.abs(e.deltaY) < 50 && (a *= 0.3), this._wheelPartialScroll += a, a = Math.floor(Math.abs(this._wheelPartialScroll)) * (this._wheelPartialScroll > 0 ? 1 : -1), this._wheelPartialScroll %= 1) : e.deltaMode === WheelEvent.DOM_DELTA_PAGE && (a *= this._bufferService.rows), a;
  }
  _applyScrollModifier(e, r5) {
    return r5.altKey || r5.ctrlKey || r5.shiftKey ? e * this._optionsService.rawOptions.fastScrollSensitivity * this._optionsService.rawOptions.scrollSensitivity : e * this._optionsService.rawOptions.scrollSensitivity;
  }
  triggerMouseEvent(e) {
    if (e.col < 0 || e.col >= this._bufferService.cols || e.row < 0 || e.row >= this._bufferService.rows || e.button === 4 && e.action === 32 || e.button === 3 && e.action !== 32 || e.button !== 4 && (e.action === 2 || e.action === 3) || (e.col++, e.row++, e.action === 32 && this._lastEvent && this._equalEvents(this._lastEvent, e, this._activeEncoding === "SGR_PIXELS")) || !this._protocols[this._activeProtocol].restrict(e)) return false;
    let r5 = this._encodings[this._activeEncoding](e);
    return r5 && (this._activeEncoding === "DEFAULT" ? this._coreService.triggerBinaryEvent(r5) : this._coreService.triggerDataEvent(r5, true)), this._lastEvent = e, true;
  }
  explainEvents(e) {
    return { down: !!(e & 1), up: !!(e & 2), drag: !!(e & 4), move: !!(e & 8), wheel: !!(e & 16) };
  }
  _equalEvents(e, r5, i) {
    if (i) {
      if (e.x !== r5.x || e.y !== r5.y) return false;
    } else if (e.col !== r5.col || e.row !== r5.row) return false;
    return !(e.button !== r5.button || e.action !== r5.action || e.ctrl !== r5.ctrl || e.alt !== r5.alt || e.shift !== r5.shift);
  }
};
Te = K([F(0, X), F(1, dt), F(2, Y)], Te);
var er = [[768, 879], [1155, 1158], [1160, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1539], [1552, 1557], [1611, 1630], [1648, 1648], [1750, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2305, 2306], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2388], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2672, 2673], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2883], [2893, 2893], [2902, 2902], [2946, 2946], [3008, 3008], [3021, 3021], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3393, 3395], [3405, 3405], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3769], [3771, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3984, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4146], [4150, 4151], [4153, 4153], [4184, 4185], [4448, 4607], [4959, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6157], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7616, 7626], [7678, 7679], [8203, 8207], [8234, 8238], [8288, 8291], [8298, 8303], [8400, 8431], [12330, 12335], [12441, 12442], [43014, 43014], [43019, 43019], [43045, 43046], [64286, 64286], [65024, 65039], [65056, 65059], [65279, 65279], [65529, 65531]], Ei = [[68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [917505, 917505], [917536, 917631], [917760, 917999]], M3;
function yi(n10, t) {
  let e = 0, r5 = t.length - 1, i;
  if (n10 < t[0][0] || n10 > t[r5][1]) return false;
  for (; r5 >= e; ) if (i = e + r5 >> 1, n10 > t[i][1]) e = i + 1;
  else if (n10 < t[i][0]) r5 = i - 1;
  else return true;
  return false;
}
var xt = class {
  constructor() {
    this.version = "6";
    if (!M3) {
      M3 = new Uint8Array(65536), M3.fill(1), M3[0] = 0, M3.fill(0, 1, 32), M3.fill(0, 127, 160), M3.fill(2, 4352, 4448), M3[9001] = 2, M3[9002] = 2, M3.fill(2, 11904, 42192), M3[12351] = 1, M3.fill(2, 44032, 55204), M3.fill(2, 63744, 64256), M3.fill(2, 65040, 65050), M3.fill(2, 65072, 65136), M3.fill(2, 65280, 65377), M3.fill(2, 65504, 65511);
      for (let t = 0; t < er.length; ++t) M3.fill(0, er[t][0], er[t][1] + 1);
    }
  }
  wcwidth(t) {
    return t < 32 ? 0 : t < 127 ? 1 : t < 65536 ? M3[t] : yi(t, Ei) ? 0 : t >= 131072 && t <= 196605 || t >= 196608 && t <= 262141 ? 2 : 1;
  }
  charProperties(t, e) {
    let r5 = this.wcwidth(t), i = r5 === 0 && e !== 0;
    if (i) {
      let s = z.extractWidth(e);
      s === 0 ? i = false : s > r5 && (r5 = s);
    }
    return z.createPropertyValue(0, r5, i);
  }
};
var z = class n8 {
  constructor() {
    this._providers = /* @__PURE__ */ Object.create(null);
    this._active = "";
    this._onChange = new S2();
    this.onChange = this._onChange.event;
    let t = new xt();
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
  static createPropertyValue(t, e, r5 = false) {
    return (t & 16777215) << 3 | (e & 3) << 1 | (r5 ? 1 : 0);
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
    let e = 0, r5 = 0, i = t.length;
    for (let s = 0; s < i; ++s) {
      let a = t.charCodeAt(s);
      if (55296 <= a && a <= 56319) {
        if (++s >= i) return e + this.wcwidth(a);
        let u = t.charCodeAt(s);
        56320 <= u && u <= 57343 ? a = (a - 55296) * 1024 + u - 56320 + 65536 : e += this.wcwidth(u);
      }
      let l = this.charProperties(a, r5), c = n8.extractWidth(l);
      n8.extractShouldJoin(l) && (c -= n8.extractWidth(r5)), e += c, r5 = l;
    }
    return e;
  }
  charProperties(t, e) {
    return this._activeProvider.charProperties(t, e);
  }
};
var Tt = class {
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
function tr(n10) {
  let e = n10.buffer.lines.get(n10.buffer.ybase + n10.buffer.y - 1)?.get(n10.cols - 1), r5 = n10.buffer.lines.get(n10.buffer.ybase + n10.buffer.y);
  r5 && e && (r5.isWrapped = e[3] !== 0 && e[3] !== 32);
}
var P;
((p2) => (p2.NUL = "\0", p2.SOH = "", p2.STX = "", p2.ETX = "", p2.EOT = "", p2.ENQ = "", p2.ACK = "", p2.BEL = "\x07", p2.BS = "\b", p2.HT = "	", p2.LF = `
`, p2.VT = "\v", p2.FF = "\f", p2.CR = "\r", p2.SO = "", p2.SI = "", p2.DLE = "", p2.DC1 = "", p2.DC2 = "", p2.DC3 = "", p2.DC4 = "", p2.NAK = "", p2.SYN = "", p2.ETB = "", p2.CAN = "", p2.EM = "", p2.SUB = "", p2.ESC = "\x1B", p2.FS = "", p2.GS = "", p2.RS = "", p2.US = "", p2.SP = " ", p2.DEL = ""))(P ||= {});
var ke;
((f) => (f.PAD = "", f.HOP = "", f.BPH = "", f.NBH = "", f.IND = "", f.NEL = "", f.SSA = "", f.ESA = "", f.HTS = "", f.HTJ = "", f.VTS = "", f.PLD = "", f.PLU = "", f.RI = "", f.SS2 = "", f.SS3 = "", f.DCS = "", f.PU1 = "", f.PU2 = "", f.STS = "", f.CCH = "", f.MW = "", f.SPA = "", f.EPA = "", f.SOS = "", f.SGCI = "", f.SCI = "", f.CSI = "", f.ST = "", f.OSC = "", f.PM = "", f.APC = ""))(ke ||= {});
var Ci;
((t) => t.ST = `${P.ESC}\\`)(Ci ||= {});
var Be = 2147483647, Di = 256, Se = class n9 {
  constructor(t = 32, e = 32) {
    this.maxLength = t;
    this.maxSubParamsLength = e;
    if (e > Di) throw new Error("maxSubParamsLength must not be greater than 256");
    this.params = new Int32Array(t), this.length = 0, this._subParams = new Int32Array(e), this._subParamsLength = 0, this._subParamsIdx = new Uint16Array(t), this._rejectDigits = false, this._rejectSubDigits = false, this._digitIsSub = false;
  }
  static fromArray(t) {
    let e = new n9();
    if (!t.length) return e;
    for (let r5 = Array.isArray(t[0]) ? 1 : 0; r5 < t.length; ++r5) {
      let i = t[r5];
      if (Array.isArray(i)) for (let s = 0; s < i.length; ++s) e.addSubParam(i[s]);
      else e.addParam(i);
    }
    return e;
  }
  clone() {
    let t = new n9(this.maxLength, this.maxSubParamsLength);
    return t.params.set(this.params), t.length = this.length, t._subParams.set(this._subParams), t._subParamsLength = this._subParamsLength, t._subParamsIdx.set(this._subParamsIdx), t._rejectDigits = this._rejectDigits, t._rejectSubDigits = this._rejectSubDigits, t._digitIsSub = this._digitIsSub, t;
  }
  toArray() {
    let t = [];
    for (let e = 0; e < this.length; ++e) {
      t.push(this.params[e]);
      let r5 = this._subParamsIdx[e] >> 8, i = this._subParamsIdx[e] & 255;
      i - r5 > 0 && t.push(Array.prototype.slice.call(this._subParams, r5, i));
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
    this._subParamsIdx[this.length] = this._subParamsLength << 8 | this._subParamsLength, this.params[this.length++] = t > Be ? Be : t;
  }
  addSubParam(t) {
    if (this._digitIsSub = true, !!this.length) {
      if (this._rejectDigits || this._subParamsLength >= this.maxSubParamsLength) {
        this._rejectSubDigits = true;
        return;
      }
      if (t < -1) throw new Error("values lesser than -1 are not allowed");
      this._subParams[this._subParamsLength++] = t > Be ? Be : t, this._subParamsIdx[this.length - 1]++;
    }
  }
  hasSubParams(t) {
    return (this._subParamsIdx[t] & 255) - (this._subParamsIdx[t] >> 8) > 0;
  }
  getSubParams(t) {
    let e = this._subParamsIdx[t] >> 8, r5 = this._subParamsIdx[t] & 255;
    return r5 - e > 0 ? this._subParams.subarray(e, r5) : null;
  }
  getSubParamsAll() {
    let t = {};
    for (let e = 0; e < this.length; ++e) {
      let r5 = this._subParamsIdx[e] >> 8, i = this._subParamsIdx[e] & 255;
      i - r5 > 0 && (t[e] = this._subParams.slice(r5, i));
    }
    return t;
  }
  addDigit(t) {
    let e;
    if (this._rejectDigits || !(e = this._digitIsSub ? this._subParamsLength : this.length) || this._digitIsSub && this._rejectSubDigits) return;
    let r5 = this._digitIsSub ? this._subParams : this.params, i = r5[e - 1];
    r5[e - 1] = ~i ? Math.min(i * 10 + t, Be) : t;
  }
};
var Le = [], St = class {
  constructor() {
    this._state = 0;
    this._active = Le;
    this._id = -1;
    this._handlers = /* @__PURE__ */ Object.create(null);
    this._handlerFb = () => {
    };
    this._stack = { paused: false, loopPosition: 0, fallThrough: false };
  }
  registerHandler(t, e) {
    this._handlers[t] === void 0 && (this._handlers[t] = []);
    let r5 = this._handlers[t];
    return r5.push(e), { dispose: () => {
      let i = r5.indexOf(e);
      i !== -1 && r5.splice(i, 1);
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
    }, this._active = Le;
  }
  reset() {
    if (this._state === 2) for (let t = this._stack.paused ? this._stack.loopPosition - 1 : this._active.length - 1; t >= 0; --t) this._active[t].end(false);
    this._stack.paused = false, this._active = Le, this._id = -1, this._state = 0;
  }
  _start() {
    if (this._active = this._handlers[this._id] || Le, !this._active.length) this._handlerFb(this._id, "START");
    else for (let t = this._active.length - 1; t >= 0; t--) this._active[t].start();
  }
  _put(t, e, r5) {
    if (!this._active.length) this._handlerFb(this._id, "PUT", le(t, e, r5));
    else for (let i = this._active.length - 1; i >= 0; i--) this._active[i].put(t, e, r5);
  }
  start() {
    this.reset(), this._state = 1;
  }
  put(t, e, r5) {
    if (this._state !== 3) {
      if (this._state === 1) for (; e < r5; ) {
        let i = t[e++];
        if (i === 59) {
          this._state = 2, this._start();
          break;
        }
        if (i < 48 || 57 < i) {
          this._state = 3;
          return;
        }
        this._id === -1 && (this._id = 0), this._id = this._id * 10 + i - 48;
      }
      this._state === 2 && r5 - e > 0 && this._put(t, e, r5);
    }
  }
  end(t, e = true) {
    if (this._state !== 0) {
      if (this._state !== 3) if (this._state === 1 && this._start(), !this._active.length) this._handlerFb(this._id, "END", t);
      else {
        let r5 = false, i = this._active.length - 1, s = false;
        if (this._stack.paused && (i = this._stack.loopPosition - 1, r5 = e, s = this._stack.fallThrough, this._stack.paused = false), !s && r5 === false) {
          for (; i >= 0 && (r5 = this._active[i].end(t), r5 !== true); i--) if (r5 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = i, this._stack.fallThrough = false, r5;
          i--;
        }
        for (; i >= 0; i--) if (r5 = this._active[i].end(false), r5 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = i, this._stack.fallThrough = true, r5;
      }
      this._active = Le, this._id = -1, this._state = 0;
    }
  }
}, U = class {
  constructor(t) {
    this._handler = t;
    this._data = "";
    this._hitLimit = false;
  }
  start() {
    this._data = "", this._hitLimit = false;
  }
  put(t, e, r5) {
    this._hitLimit || (this._data += le(t, e, r5), this._data.length > 1e7 && (this._data = "", this._hitLimit = true));
  }
  end(t) {
    let e = false;
    if (this._hitLimit) e = false;
    else if (t && (e = this._handler(this._data), e instanceof Promise)) return e.then((r5) => (this._data = "", this._hitLimit = false, r5));
    return this._data = "", this._hitLimit = false, e;
  }
};
var Me = [], Et = class {
  constructor() {
    this._handlers = /* @__PURE__ */ Object.create(null);
    this._active = Me;
    this._ident = 0;
    this._handlerFb = () => {
    };
    this._stack = { paused: false, loopPosition: 0, fallThrough: false };
  }
  dispose() {
    this._handlers = /* @__PURE__ */ Object.create(null), this._handlerFb = () => {
    }, this._active = Me;
  }
  registerHandler(t, e) {
    this._handlers[t] === void 0 && (this._handlers[t] = []);
    let r5 = this._handlers[t];
    return r5.push(e), { dispose: () => {
      let i = r5.indexOf(e);
      i !== -1 && r5.splice(i, 1);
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
    this._stack.paused = false, this._active = Me, this._ident = 0;
  }
  hook(t, e) {
    if (this.reset(), this._ident = t, this._active = this._handlers[t] || Me, !this._active.length) this._handlerFb(this._ident, "HOOK", e);
    else for (let r5 = this._active.length - 1; r5 >= 0; r5--) this._active[r5].hook(e);
  }
  put(t, e, r5) {
    if (!this._active.length) this._handlerFb(this._ident, "PUT", le(t, e, r5));
    else for (let i = this._active.length - 1; i >= 0; i--) this._active[i].put(t, e, r5);
  }
  unhook(t, e = true) {
    if (!this._active.length) this._handlerFb(this._ident, "UNHOOK", t);
    else {
      let r5 = false, i = this._active.length - 1, s = false;
      if (this._stack.paused && (i = this._stack.loopPosition - 1, r5 = e, s = this._stack.fallThrough, this._stack.paused = false), !s && r5 === false) {
        for (; i >= 0 && (r5 = this._active[i].unhook(t), r5 !== true); i--) if (r5 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = i, this._stack.fallThrough = false, r5;
        i--;
      }
      for (; i >= 0; i--) if (r5 = this._active[i].unhook(false), r5 instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = i, this._stack.fallThrough = true, r5;
    }
    this._active = Me, this._ident = 0;
  }
}, Ne = new Se();
Ne.addParam(0);
var He = class {
  constructor(t) {
    this._handler = t;
    this._data = "";
    this._params = Ne;
    this._hitLimit = false;
  }
  hook(t) {
    this._params = t.length > 1 || t.params[0] ? t.clone() : Ne, this._data = "", this._hitLimit = false;
  }
  put(t, e, r5) {
    this._hitLimit || (this._data += le(t, e, r5), this._data.length > 1e7 && (this._data = "", this._hitLimit = true));
  }
  unhook(t) {
    let e = false;
    if (this._hitLimit) e = false;
    else if (t && (e = this._handler(this._data, this._params), e instanceof Promise)) return e.then((r5) => (this._params = Ne, this._data = "", this._hitLimit = false, r5));
    return this._params = Ne, this._data = "", this._hitLimit = false, e;
  }
};
var ir = class {
  constructor(t) {
    this.table = new Uint8Array(t);
  }
  setDefault(t, e) {
    this.table.fill(t << 4 | e);
  }
  add(t, e, r5, i) {
    this.table[e << 8 | t] = r5 << 4 | i;
  }
  addMany(t, e, r5, i) {
    for (let s = 0; s < t.length; s++) this.table[e << 8 | t[s]] = r5 << 4 | i;
  }
}, q = 160, Ai = (function() {
  let n10 = new ir(4095), e = Array.apply(null, Array(256)).map((c, u) => u), r5 = (c, u) => e.slice(c, u), i = r5(32, 127), s = r5(0, 24);
  s.push(25), s.push.apply(s, r5(28, 32));
  let a = r5(0, 14), l;
  n10.setDefault(1, 0), n10.addMany(i, 0, 2, 0);
  for (l in a) n10.addMany([24, 26, 153, 154], l, 3, 0), n10.addMany(r5(128, 144), l, 3, 0), n10.addMany(r5(144, 152), l, 3, 0), n10.add(156, l, 0, 0), n10.add(27, l, 11, 1), n10.add(157, l, 4, 8), n10.addMany([152, 158, 159], l, 0, 7), n10.add(155, l, 11, 3), n10.add(144, l, 11, 9);
  return n10.addMany(s, 0, 3, 0), n10.addMany(s, 1, 3, 1), n10.add(127, 1, 0, 1), n10.addMany(s, 8, 0, 8), n10.addMany(s, 3, 3, 3), n10.add(127, 3, 0, 3), n10.addMany(s, 4, 3, 4), n10.add(127, 4, 0, 4), n10.addMany(s, 6, 3, 6), n10.addMany(s, 5, 3, 5), n10.add(127, 5, 0, 5), n10.addMany(s, 2, 3, 2), n10.add(127, 2, 0, 2), n10.add(93, 1, 4, 8), n10.addMany(i, 8, 5, 8), n10.add(127, 8, 5, 8), n10.addMany([156, 27, 24, 26, 7], 8, 6, 0), n10.addMany(r5(28, 32), 8, 0, 8), n10.addMany([88, 94, 95], 1, 0, 7), n10.addMany(i, 7, 0, 7), n10.addMany(s, 7, 0, 7), n10.add(156, 7, 0, 0), n10.add(127, 7, 0, 7), n10.add(91, 1, 11, 3), n10.addMany(r5(64, 127), 3, 7, 0), n10.addMany(r5(48, 60), 3, 8, 4), n10.addMany([60, 61, 62, 63], 3, 9, 4), n10.addMany(r5(48, 60), 4, 8, 4), n10.addMany(r5(64, 127), 4, 7, 0), n10.addMany([60, 61, 62, 63], 4, 0, 6), n10.addMany(r5(32, 64), 6, 0, 6), n10.add(127, 6, 0, 6), n10.addMany(r5(64, 127), 6, 0, 0), n10.addMany(r5(32, 48), 3, 9, 5), n10.addMany(r5(32, 48), 5, 9, 5), n10.addMany(r5(48, 64), 5, 0, 6), n10.addMany(r5(64, 127), 5, 7, 0), n10.addMany(r5(32, 48), 4, 9, 5), n10.addMany(r5(32, 48), 1, 9, 2), n10.addMany(r5(32, 48), 2, 9, 2), n10.addMany(r5(48, 127), 2, 10, 0), n10.addMany(r5(48, 80), 1, 10, 0), n10.addMany(r5(81, 88), 1, 10, 0), n10.addMany([89, 90, 92], 1, 10, 0), n10.addMany(r5(96, 127), 1, 10, 0), n10.add(80, 1, 11, 9), n10.addMany(s, 9, 0, 9), n10.add(127, 9, 0, 9), n10.addMany(r5(28, 32), 9, 0, 9), n10.addMany(r5(32, 48), 9, 9, 12), n10.addMany(r5(48, 60), 9, 8, 10), n10.addMany([60, 61, 62, 63], 9, 9, 10), n10.addMany(s, 11, 0, 11), n10.addMany(r5(32, 128), 11, 0, 11), n10.addMany(r5(28, 32), 11, 0, 11), n10.addMany(s, 10, 0, 10), n10.add(127, 10, 0, 10), n10.addMany(r5(28, 32), 10, 0, 10), n10.addMany(r5(48, 60), 10, 8, 10), n10.addMany([60, 61, 62, 63], 10, 0, 11), n10.addMany(r5(32, 48), 10, 9, 12), n10.addMany(s, 12, 0, 12), n10.add(127, 12, 0, 12), n10.addMany(r5(28, 32), 12, 0, 12), n10.addMany(r5(32, 48), 12, 9, 12), n10.addMany(r5(48, 64), 12, 0, 11), n10.addMany(r5(64, 127), 12, 12, 13), n10.addMany(r5(64, 127), 10, 12, 13), n10.addMany(r5(64, 127), 9, 12, 13), n10.addMany(s, 13, 13, 13), n10.addMany(i, 13, 13, 13), n10.add(127, 13, 0, 13), n10.addMany([27, 156, 24, 26], 13, 14, 0), n10.add(q, 0, 2, 0), n10.add(q, 8, 5, 8), n10.add(q, 6, 0, 6), n10.add(q, 11, 0, 11), n10.add(q, 13, 13, 13), n10;
})(), yt = class extends A {
  constructor(e = Ai) {
    super();
    this._transitions = e;
    this._parseStack = { state: 0, handlers: [], handlerPos: 0, transition: 0, chunkPos: 0 };
    this.initialState = 0, this.currentState = this.initialState, this._params = new Se(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0, this._printHandlerFb = (r5, i, s) => {
    }, this._executeHandlerFb = (r5) => {
    }, this._csiHandlerFb = (r5, i) => {
    }, this._escHandlerFb = (r5) => {
    }, this._errorHandlerFb = (r5) => r5, this._printHandler = this._printHandlerFb, this._executeHandlers = /* @__PURE__ */ Object.create(null), this._csiHandlers = /* @__PURE__ */ Object.create(null), this._escHandlers = /* @__PURE__ */ Object.create(null), this._register(J(() => {
      this._csiHandlers = /* @__PURE__ */ Object.create(null), this._executeHandlers = /* @__PURE__ */ Object.create(null), this._escHandlers = /* @__PURE__ */ Object.create(null);
    })), this._oscParser = this._register(new St()), this._dcsParser = this._register(new Et()), this._errorHandler = this._errorHandlerFb, this.registerEscHandler({ final: "\\" }, () => true);
  }
  _identifier(e, r5 = [64, 126]) {
    let i = 0;
    if (e.prefix) {
      if (e.prefix.length > 1) throw new Error("only one byte as prefix supported");
      if (i = e.prefix.charCodeAt(0), i && 60 > i || i > 63) throw new Error("prefix must be in range 0x3c .. 0x3f");
    }
    if (e.intermediates) {
      if (e.intermediates.length > 2) throw new Error("only two bytes as intermediates are supported");
      for (let a = 0; a < e.intermediates.length; ++a) {
        let l = e.intermediates.charCodeAt(a);
        if (32 > l || l > 47) throw new Error("intermediate must be in range 0x20 .. 0x2f");
        i <<= 8, i |= l;
      }
    }
    if (e.final.length !== 1) throw new Error("final must be a single byte");
    let s = e.final.charCodeAt(0);
    if (r5[0] > s || s > r5[1]) throw new Error(`final must be in range ${r5[0]} .. ${r5[1]}`);
    return i <<= 8, i |= s, i;
  }
  identToString(e) {
    let r5 = [];
    for (; e; ) r5.push(String.fromCharCode(e & 255)), e >>= 8;
    return r5.reverse().join("");
  }
  setPrintHandler(e) {
    this._printHandler = e;
  }
  clearPrintHandler() {
    this._printHandler = this._printHandlerFb;
  }
  registerEscHandler(e, r5) {
    let i = this._identifier(e, [48, 126]);
    this._escHandlers[i] === void 0 && (this._escHandlers[i] = []);
    let s = this._escHandlers[i];
    return s.push(r5), { dispose: () => {
      let a = s.indexOf(r5);
      a !== -1 && s.splice(a, 1);
    } };
  }
  clearEscHandler(e) {
    this._escHandlers[this._identifier(e, [48, 126])] && delete this._escHandlers[this._identifier(e, [48, 126])];
  }
  setEscHandlerFallback(e) {
    this._escHandlerFb = e;
  }
  setExecuteHandler(e, r5) {
    this._executeHandlers[e.charCodeAt(0)] = r5;
  }
  clearExecuteHandler(e) {
    this._executeHandlers[e.charCodeAt(0)] && delete this._executeHandlers[e.charCodeAt(0)];
  }
  setExecuteHandlerFallback(e) {
    this._executeHandlerFb = e;
  }
  registerCsiHandler(e, r5) {
    let i = this._identifier(e);
    this._csiHandlers[i] === void 0 && (this._csiHandlers[i] = []);
    let s = this._csiHandlers[i];
    return s.push(r5), { dispose: () => {
      let a = s.indexOf(r5);
      a !== -1 && s.splice(a, 1);
    } };
  }
  clearCsiHandler(e) {
    this._csiHandlers[this._identifier(e)] && delete this._csiHandlers[this._identifier(e)];
  }
  setCsiHandlerFallback(e) {
    this._csiHandlerFb = e;
  }
  registerDcsHandler(e, r5) {
    return this._dcsParser.registerHandler(this._identifier(e), r5);
  }
  clearDcsHandler(e) {
    this._dcsParser.clearHandler(this._identifier(e));
  }
  setDcsHandlerFallback(e) {
    this._dcsParser.setHandlerFallback(e);
  }
  registerOscHandler(e, r5) {
    return this._oscParser.registerHandler(e, r5);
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
  _preserveStack(e, r5, i, s, a) {
    this._parseStack.state = e, this._parseStack.handlers = r5, this._parseStack.handlerPos = i, this._parseStack.transition = s, this._parseStack.chunkPos = a;
  }
  parse(e, r5, i) {
    let s = 0, a = 0, l = 0, c;
    if (this._parseStack.state) if (this._parseStack.state === 2) this._parseStack.state = 0, l = this._parseStack.chunkPos + 1;
    else {
      if (i === void 0 || this._parseStack.state === 1) throw this._parseStack.state = 1, new Error("improper continuation due to previous async handler, giving up parsing");
      let u = this._parseStack.handlers, m2 = this._parseStack.handlerPos - 1;
      switch (this._parseStack.state) {
        case 3:
          if (i === false && m2 > -1) {
            for (; m2 >= 0 && (c = u[m2](this._params), c !== true); m2--) if (c instanceof Promise) return this._parseStack.handlerPos = m2, c;
          }
          this._parseStack.handlers = [];
          break;
        case 4:
          if (i === false && m2 > -1) {
            for (; m2 >= 0 && (c = u[m2](), c !== true); m2--) if (c instanceof Promise) return this._parseStack.handlerPos = m2, c;
          }
          this._parseStack.handlers = [];
          break;
        case 6:
          if (s = e[this._parseStack.chunkPos], c = this._dcsParser.unhook(s !== 24 && s !== 26, i), c) return c;
          s === 27 && (this._parseStack.transition |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0;
          break;
        case 5:
          if (s = e[this._parseStack.chunkPos], c = this._oscParser.end(s !== 24 && s !== 26, i), c) return c;
          s === 27 && (this._parseStack.transition |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0;
          break;
      }
      this._parseStack.state = 0, l = this._parseStack.chunkPos + 1, this.precedingJoinState = 0, this.currentState = this._parseStack.transition & 15;
    }
    for (let u = l; u < r5; ++u) {
      switch (s = e[u], a = this._transitions.table[this.currentState << 8 | (s < 160 ? s : q)], a >> 4) {
        case 2:
          for (let _2 = u + 1; ; ++_2) {
            if (_2 >= r5 || (s = e[_2]) < 32 || s > 126 && s < q) {
              this._printHandler(e, u, _2), u = _2 - 1;
              break;
            }
            if (++_2 >= r5 || (s = e[_2]) < 32 || s > 126 && s < q) {
              this._printHandler(e, u, _2), u = _2 - 1;
              break;
            }
            if (++_2 >= r5 || (s = e[_2]) < 32 || s > 126 && s < q) {
              this._printHandler(e, u, _2), u = _2 - 1;
              break;
            }
            if (++_2 >= r5 || (s = e[_2]) < 32 || s > 126 && s < q) {
              this._printHandler(e, u, _2), u = _2 - 1;
              break;
            }
          }
          break;
        case 3:
          this._executeHandlers[s] ? this._executeHandlers[s]() : this._executeHandlerFb(s), this.precedingJoinState = 0;
          break;
        case 0:
          break;
        case 1:
          if (this._errorHandler({ position: u, code: s, currentState: this.currentState, collect: this._collect, params: this._params, abort: false }).abort) return;
          break;
        case 7:
          let o = this._csiHandlers[this._collect << 8 | s], h = o ? o.length - 1 : -1;
          for (; h >= 0 && (c = o[h](this._params), c !== true); h--) if (c instanceof Promise) return this._preserveStack(3, o, h, a, u), c;
          h < 0 && this._csiHandlerFb(this._collect << 8 | s, this._params), this.precedingJoinState = 0;
          break;
        case 8:
          do
            switch (s) {
              case 59:
                this._params.addParam(0);
                break;
              case 58:
                this._params.addSubParam(-1);
                break;
              default:
                this._params.addDigit(s - 48);
            }
          while (++u < r5 && (s = e[u]) > 47 && s < 60);
          u--;
          break;
        case 9:
          this._collect <<= 8, this._collect |= s;
          break;
        case 10:
          let x = this._escHandlers[this._collect << 8 | s], v2 = x ? x.length - 1 : -1;
          for (; v2 >= 0 && (c = x[v2](), c !== true); v2--) if (c instanceof Promise) return this._preserveStack(4, x, v2, a, u), c;
          v2 < 0 && this._escHandlerFb(this._collect << 8 | s), this.precedingJoinState = 0;
          break;
        case 11:
          this._params.reset(), this._params.addParam(0), this._collect = 0;
          break;
        case 12:
          this._dcsParser.hook(this._collect << 8 | s, this._params);
          break;
        case 13:
          for (let _2 = u + 1; ; ++_2) if (_2 >= r5 || (s = e[_2]) === 24 || s === 26 || s === 27 || s > 127 && s < q) {
            this._dcsParser.put(e, u, _2), u = _2 - 1;
            break;
          }
          break;
        case 14:
          if (c = this._dcsParser.unhook(s !== 24 && s !== 26), c) return this._preserveStack(6, [], 0, a, u), c;
          s === 27 && (a |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0;
          break;
        case 4:
          this._oscParser.start();
          break;
        case 5:
          for (let _2 = u + 1; ; _2++) if (_2 >= r5 || (s = e[_2]) < 32 || s > 127 && s < q) {
            this._oscParser.put(e, u, _2), u = _2 - 1;
            break;
          }
          break;
        case 6:
          if (c = this._oscParser.end(s !== 24 && s !== 26), c) return this._preserveStack(5, [], 0, a, u), c;
          s === 27 && (a |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0;
          break;
      }
      this.currentState = a & 15;
    }
  }
};
var Oi = /^([\da-f])\/([\da-f])\/([\da-f])$|^([\da-f]{2})\/([\da-f]{2})\/([\da-f]{2})$|^([\da-f]{3})\/([\da-f]{3})\/([\da-f]{3})$|^([\da-f]{4})\/([\da-f]{4})\/([\da-f]{4})$/, Ri = /^[\da-f]+$/;
function sr(n10) {
  if (!n10) return;
  let t = n10.toLowerCase();
  if (t.indexOf("rgb:") === 0) {
    t = t.slice(4);
    let e = Oi.exec(t);
    if (e) {
      let r5 = e[1] ? 15 : e[4] ? 255 : e[7] ? 4095 : 65535;
      return [Math.round(parseInt(e[1] || e[4] || e[7] || e[10], 16) / r5 * 255), Math.round(parseInt(e[2] || e[5] || e[8] || e[11], 16) / r5 * 255), Math.round(parseInt(e[3] || e[6] || e[9] || e[12], 16) / r5 * 255)];
    }
  } else if (t.indexOf("#") === 0 && (t = t.slice(1), Ri.exec(t) && [3, 6, 9, 12].includes(t.length))) {
    let e = t.length / 3, r5 = [0, 0, 0];
    for (let i = 0; i < 3; ++i) {
      let s = parseInt(t.slice(e * i, e * i + e), 16);
      r5[i] = e === 1 ? s << 4 : e === 2 ? s : e === 3 ? s >> 4 : s >> 8;
    }
    return r5;
  }
}
var wi = { "(": 0, ")": 1, "*": 2, "+": 3, "-": 1, ".": 2 }, ie2 = 131072, zr = 10;
function qr(n10, t) {
  if (n10 > 24) return t.setWinLines || false;
  switch (n10) {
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
var $r = 5e3, jr = 0, Ct = class extends A {
  constructor(e, r5, i, s, a, l, c, u, m2 = new yt()) {
    super();
    this._bufferService = e;
    this._charsetService = r5;
    this._coreService = i;
    this._logService = s;
    this._optionsService = a;
    this._oscLinkService = l;
    this._coreMouseService = c;
    this._unicodeService = u;
    this._parser = m2;
    this._parseBuffer = new Uint32Array(4096);
    this._stringDecoder = new Ge();
    this._utf8Decoder = new Ke2();
    this._windowTitle = "";
    this._iconName = "";
    this._windowTitleStack = [];
    this._iconNameStack = [];
    this._curAttrData = k2.clone();
    this._eraseAttrDataInternal = k2.clone();
    this._onRequestBell = this._register(new S2());
    this.onRequestBell = this._onRequestBell.event;
    this._onRequestRefreshRows = this._register(new S2());
    this.onRequestRefreshRows = this._onRequestRefreshRows.event;
    this._onRequestReset = this._register(new S2());
    this.onRequestReset = this._onRequestReset.event;
    this._onRequestSendFocus = this._register(new S2());
    this.onRequestSendFocus = this._onRequestSendFocus.event;
    this._onRequestSyncScrollBar = this._register(new S2());
    this.onRequestSyncScrollBar = this._onRequestSyncScrollBar.event;
    this._onRequestWindowsOptionsReport = this._register(new S2());
    this.onRequestWindowsOptionsReport = this._onRequestWindowsOptionsReport.event;
    this._onA11yChar = this._register(new S2());
    this.onA11yChar = this._onA11yChar.event;
    this._onA11yTab = this._register(new S2());
    this.onA11yTab = this._onA11yTab.event;
    this._onCursorMove = this._register(new S2());
    this.onCursorMove = this._onCursorMove.event;
    this._onLineFeed = this._register(new S2());
    this.onLineFeed = this._onLineFeed.event;
    this._onScroll = this._register(new S2());
    this.onScroll = this._onScroll.event;
    this._onTitleChange = this._register(new S2());
    this.onTitleChange = this._onTitleChange.event;
    this._onColor = this._register(new S2());
    this.onColor = this._onColor.event;
    this._parseStack = { paused: false, cursorStartX: 0, cursorStartY: 0, decodedLength: 0, position: 0 };
    this._specialColors = [256, 257, 258];
    this._register(this._parser), this._dirtyRowTracker = new Fe2(this._bufferService), this._activeBuffer = this._bufferService.buffer, this._register(this._bufferService.buffers.onBufferActivate((o) => this._activeBuffer = o.activeBuffer)), this._parser.setCsiHandlerFallback((o, h) => {
      this._logService.debug("Unknown CSI code: ", { identifier: this._parser.identToString(o), params: h.toArray() });
    }), this._parser.setEscHandlerFallback((o) => {
      this._logService.debug("Unknown ESC code: ", { identifier: this._parser.identToString(o) });
    }), this._parser.setExecuteHandlerFallback((o) => {
      this._logService.debug("Unknown EXECUTE code: ", { code: o });
    }), this._parser.setOscHandlerFallback((o, h, x) => {
      this._logService.debug("Unknown OSC code: ", { identifier: o, action: h, data: x });
    }), this._parser.setDcsHandlerFallback((o, h, x) => {
      h === "HOOK" && (x = x.toArray()), this._logService.debug("Unknown DCS code: ", { identifier: this._parser.identToString(o), action: h, payload: x });
    }), this._parser.setPrintHandler((o, h, x) => this.print(o, h, x)), this._parser.registerCsiHandler({ final: "@" }, (o) => this.insertChars(o)), this._parser.registerCsiHandler({ intermediates: " ", final: "@" }, (o) => this.scrollLeft(o)), this._parser.registerCsiHandler({ final: "A" }, (o) => this.cursorUp(o)), this._parser.registerCsiHandler({ intermediates: " ", final: "A" }, (o) => this.scrollRight(o)), this._parser.registerCsiHandler({ final: "B" }, (o) => this.cursorDown(o)), this._parser.registerCsiHandler({ final: "C" }, (o) => this.cursorForward(o)), this._parser.registerCsiHandler({ final: "D" }, (o) => this.cursorBackward(o)), this._parser.registerCsiHandler({ final: "E" }, (o) => this.cursorNextLine(o)), this._parser.registerCsiHandler({ final: "F" }, (o) => this.cursorPrecedingLine(o)), this._parser.registerCsiHandler({ final: "G" }, (o) => this.cursorCharAbsolute(o)), this._parser.registerCsiHandler({ final: "H" }, (o) => this.cursorPosition(o)), this._parser.registerCsiHandler({ final: "I" }, (o) => this.cursorForwardTab(o)), this._parser.registerCsiHandler({ final: "J" }, (o) => this.eraseInDisplay(o, false)), this._parser.registerCsiHandler({ prefix: "?", final: "J" }, (o) => this.eraseInDisplay(o, true)), this._parser.registerCsiHandler({ final: "K" }, (o) => this.eraseInLine(o, false)), this._parser.registerCsiHandler({ prefix: "?", final: "K" }, (o) => this.eraseInLine(o, true)), this._parser.registerCsiHandler({ final: "L" }, (o) => this.insertLines(o)), this._parser.registerCsiHandler({ final: "M" }, (o) => this.deleteLines(o)), this._parser.registerCsiHandler({ final: "P" }, (o) => this.deleteChars(o)), this._parser.registerCsiHandler({ final: "S" }, (o) => this.scrollUp(o)), this._parser.registerCsiHandler({ final: "T" }, (o) => this.scrollDown(o)), this._parser.registerCsiHandler({ final: "X" }, (o) => this.eraseChars(o)), this._parser.registerCsiHandler({ final: "Z" }, (o) => this.cursorBackwardTab(o)), this._parser.registerCsiHandler({ final: "`" }, (o) => this.charPosAbsolute(o)), this._parser.registerCsiHandler({ final: "a" }, (o) => this.hPositionRelative(o)), this._parser.registerCsiHandler({ final: "b" }, (o) => this.repeatPrecedingCharacter(o)), this._parser.registerCsiHandler({ final: "c" }, (o) => this.sendDeviceAttributesPrimary(o)), this._parser.registerCsiHandler({ prefix: ">", final: "c" }, (o) => this.sendDeviceAttributesSecondary(o)), this._parser.registerCsiHandler({ final: "d" }, (o) => this.linePosAbsolute(o)), this._parser.registerCsiHandler({ final: "e" }, (o) => this.vPositionRelative(o)), this._parser.registerCsiHandler({ final: "f" }, (o) => this.hVPosition(o)), this._parser.registerCsiHandler({ final: "g" }, (o) => this.tabClear(o)), this._parser.registerCsiHandler({ final: "h" }, (o) => this.setMode(o)), this._parser.registerCsiHandler({ prefix: "?", final: "h" }, (o) => this.setModePrivate(o)), this._parser.registerCsiHandler({ final: "l" }, (o) => this.resetMode(o)), this._parser.registerCsiHandler({ prefix: "?", final: "l" }, (o) => this.resetModePrivate(o)), this._parser.registerCsiHandler({ final: "m" }, (o) => this.charAttributes(o)), this._parser.registerCsiHandler({ final: "n" }, (o) => this.deviceStatus(o)), this._parser.registerCsiHandler({ prefix: "?", final: "n" }, (o) => this.deviceStatusPrivate(o)), this._parser.registerCsiHandler({ intermediates: "!", final: "p" }, (o) => this.softReset(o)), this._parser.registerCsiHandler({ intermediates: " ", final: "q" }, (o) => this.setCursorStyle(o)), this._parser.registerCsiHandler({ final: "r" }, (o) => this.setScrollRegion(o)), this._parser.registerCsiHandler({ final: "s" }, (o) => this.saveCursor(o)), this._parser.registerCsiHandler({ final: "t" }, (o) => this.windowOptions(o)), this._parser.registerCsiHandler({ final: "u" }, (o) => this.restoreCursor(o)), this._parser.registerCsiHandler({ intermediates: "'", final: "}" }, (o) => this.insertColumns(o)), this._parser.registerCsiHandler({ intermediates: "'", final: "~" }, (o) => this.deleteColumns(o)), this._parser.registerCsiHandler({ intermediates: '"', final: "q" }, (o) => this.selectProtected(o)), this._parser.registerCsiHandler({ intermediates: "$", final: "p" }, (o) => this.requestMode(o, true)), this._parser.registerCsiHandler({ prefix: "?", intermediates: "$", final: "p" }, (o) => this.requestMode(o, false)), this._parser.setExecuteHandler(P.BEL, () => this.bell()), this._parser.setExecuteHandler(P.LF, () => this.lineFeed()), this._parser.setExecuteHandler(P.VT, () => this.lineFeed()), this._parser.setExecuteHandler(P.FF, () => this.lineFeed()), this._parser.setExecuteHandler(P.CR, () => this.carriageReturn()), this._parser.setExecuteHandler(P.BS, () => this.backspace()), this._parser.setExecuteHandler(P.HT, () => this.tab()), this._parser.setExecuteHandler(P.SO, () => this.shiftOut()), this._parser.setExecuteHandler(P.SI, () => this.shiftIn()), this._parser.setExecuteHandler(ke.IND, () => this.index()), this._parser.setExecuteHandler(ke.NEL, () => this.nextLine()), this._parser.setExecuteHandler(ke.HTS, () => this.tabSet()), this._parser.registerOscHandler(0, new U((o) => (this.setTitle(o), this.setIconName(o), true))), this._parser.registerOscHandler(1, new U((o) => this.setIconName(o))), this._parser.registerOscHandler(2, new U((o) => this.setTitle(o))), this._parser.registerOscHandler(4, new U((o) => this.setOrReportIndexedColor(o))), this._parser.registerOscHandler(8, new U((o) => this.setHyperlink(o))), this._parser.registerOscHandler(10, new U((o) => this.setOrReportFgColor(o))), this._parser.registerOscHandler(11, new U((o) => this.setOrReportBgColor(o))), this._parser.registerOscHandler(12, new U((o) => this.setOrReportCursorColor(o))), this._parser.registerOscHandler(104, new U((o) => this.restoreIndexedColor(o))), this._parser.registerOscHandler(110, new U((o) => this.restoreFgColor(o))), this._parser.registerOscHandler(111, new U((o) => this.restoreBgColor(o))), this._parser.registerOscHandler(112, new U((o) => this.restoreCursorColor(o))), this._parser.registerEscHandler({ final: "7" }, () => this.saveCursor()), this._parser.registerEscHandler({ final: "8" }, () => this.restoreCursor()), this._parser.registerEscHandler({ final: "D" }, () => this.index()), this._parser.registerEscHandler({ final: "E" }, () => this.nextLine()), this._parser.registerEscHandler({ final: "H" }, () => this.tabSet()), this._parser.registerEscHandler({ final: "M" }, () => this.reverseIndex()), this._parser.registerEscHandler({ final: "=" }, () => this.keypadApplicationMode()), this._parser.registerEscHandler({ final: ">" }, () => this.keypadNumericMode()), this._parser.registerEscHandler({ final: "c" }, () => this.fullReset()), this._parser.registerEscHandler({ final: "n" }, () => this.setgLevel(2)), this._parser.registerEscHandler({ final: "o" }, () => this.setgLevel(3)), this._parser.registerEscHandler({ final: "|" }, () => this.setgLevel(3)), this._parser.registerEscHandler({ final: "}" }, () => this.setgLevel(2)), this._parser.registerEscHandler({ final: "~" }, () => this.setgLevel(1)), this._parser.registerEscHandler({ intermediates: "%", final: "@" }, () => this.selectDefaultCharset()), this._parser.registerEscHandler({ intermediates: "%", final: "G" }, () => this.selectDefaultCharset());
    for (let o in B) this._parser.registerEscHandler({ intermediates: "(", final: o }, () => this.selectCharset("(" + o)), this._parser.registerEscHandler({ intermediates: ")", final: o }, () => this.selectCharset(")" + o)), this._parser.registerEscHandler({ intermediates: "*", final: o }, () => this.selectCharset("*" + o)), this._parser.registerEscHandler({ intermediates: "+", final: o }, () => this.selectCharset("+" + o)), this._parser.registerEscHandler({ intermediates: "-", final: o }, () => this.selectCharset("-" + o)), this._parser.registerEscHandler({ intermediates: ".", final: o }, () => this.selectCharset("." + o)), this._parser.registerEscHandler({ intermediates: "/", final: o }, () => this.selectCharset("/" + o));
    this._parser.registerEscHandler({ intermediates: "#", final: "8" }, () => this.screenAlignmentPattern()), this._parser.setErrorHandler((o) => (this._logService.error("Parsing error: ", o), o)), this._parser.registerDcsHandler({ intermediates: "$", final: "q" }, new He((o, h) => this.requestStatusString(o, h)));
  }
  getAttrData() {
    return this._curAttrData;
  }
  _preserveStack(e, r5, i, s) {
    this._parseStack.paused = true, this._parseStack.cursorStartX = e, this._parseStack.cursorStartY = r5, this._parseStack.decodedLength = i, this._parseStack.position = s;
  }
  _logSlowResolvingAsync(e) {
    this._logService.logLevel <= 3 && Promise.race([e, new Promise((r5, i) => setTimeout(() => i("#SLOW_TIMEOUT"), $r))]).catch((r5) => {
      if (r5 !== "#SLOW_TIMEOUT") throw r5;
      console.warn(`async parser handler taking longer than ${$r} ms`);
    });
  }
  _getCurrentLinkId() {
    return this._curAttrData.extended.urlId;
  }
  parse(e, r5) {
    let i, s = this._activeBuffer.x, a = this._activeBuffer.y, l = 0, c = this._parseStack.paused;
    if (c) {
      if (i = this._parser.parse(this._parseBuffer, this._parseStack.decodedLength, r5)) return this._logSlowResolvingAsync(i), i;
      s = this._parseStack.cursorStartX, a = this._parseStack.cursorStartY, this._parseStack.paused = false, e.length > ie2 && (l = this._parseStack.position + ie2);
    }
    if (this._logService.logLevel <= 1 && this._logService.debug(`parsing data ${typeof e == "string" ? ` "${e}"` : ` "${Array.prototype.map.call(e, (o) => String.fromCharCode(o)).join("")}"`}`), this._logService.logLevel === 0 && this._logService.trace("parsing data (codes)", typeof e == "string" ? e.split("").map((o) => o.charCodeAt(0)) : e), this._parseBuffer.length < e.length && this._parseBuffer.length < ie2 && (this._parseBuffer = new Uint32Array(Math.min(e.length, ie2))), c || this._dirtyRowTracker.clearRange(), e.length > ie2) for (let o = l; o < e.length; o += ie2) {
      let h = o + ie2 < e.length ? o + ie2 : e.length, x = typeof e == "string" ? this._stringDecoder.decode(e.substring(o, h), this._parseBuffer) : this._utf8Decoder.decode(e.subarray(o, h), this._parseBuffer);
      if (i = this._parser.parse(this._parseBuffer, x)) return this._preserveStack(s, a, x, o), this._logSlowResolvingAsync(i), i;
    }
    else if (!c) {
      let o = typeof e == "string" ? this._stringDecoder.decode(e, this._parseBuffer) : this._utf8Decoder.decode(e, this._parseBuffer);
      if (i = this._parser.parse(this._parseBuffer, o)) return this._preserveStack(s, a, o, 0), this._logSlowResolvingAsync(i), i;
    }
    (this._activeBuffer.x !== s || this._activeBuffer.y !== a) && this._onCursorMove.fire();
    let u = this._dirtyRowTracker.end + (this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp), m2 = this._dirtyRowTracker.start + (this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
    m2 < this._bufferService.rows && this._onRequestRefreshRows.fire({ start: Math.min(m2, this._bufferService.rows - 1), end: Math.min(u, this._bufferService.rows - 1) });
  }
  print(e, r5, i) {
    let s, a, l = this._charsetService.charset, c = this._optionsService.rawOptions.screenReaderMode, u = this._bufferService.cols, m2 = this._coreService.decPrivateModes.wraparound, o = this._coreService.modes.insertMode, h = this._curAttrData, x = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._activeBuffer.x && i - r5 > 0 && x.getWidth(this._activeBuffer.x - 1) === 2 && x.setCellFromCodepoint(this._activeBuffer.x - 1, 0, 1, h);
    let v2 = this._parser.precedingJoinState;
    for (let _2 = r5; _2 < i; ++_2) {
      if (s = e[_2], s < 127 && l) {
        let L = l[String.fromCharCode(s)];
        L && (s = L.charCodeAt(0));
      }
      let d = this._unicodeService.charProperties(s, v2);
      a = z.extractWidth(d);
      let R = z.extractShouldJoin(d), w2 = R ? z.extractWidth(v2) : 0;
      if (v2 = d, c && this._onA11yChar.fire($(s)), this._getCurrentLinkId() && this._oscLinkService.addLineToLink(this._getCurrentLinkId(), this._activeBuffer.ybase + this._activeBuffer.y), this._activeBuffer.x + a - w2 > u) {
        if (m2) {
          let L = x, g2 = this._activeBuffer.x - w2;
          for (this._activeBuffer.x = w2, this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData(), true)) : (this._activeBuffer.y >= this._bufferService.rows && (this._activeBuffer.y = this._bufferService.rows - 1), this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = true), x = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y), w2 > 0 && x instanceof Z && x.copyCellsFrom(L, g2, 0, w2, false); g2 < u; ) L.setCellFromCodepoint(g2++, 0, 1, h);
        } else if (this._activeBuffer.x = u - 1, a === 2) continue;
      }
      if (R && this._activeBuffer.x) {
        let L = x.getWidth(this._activeBuffer.x - 1) ? 1 : 2;
        x.addCodepointToCell(this._activeBuffer.x - L, s, a);
        for (let g2 = a - w2; --g2 >= 0; ) x.setCellFromCodepoint(this._activeBuffer.x++, 0, 0, h);
        continue;
      }
      if (o && (x.insertCells(this._activeBuffer.x, a - w2, this._activeBuffer.getNullCell(h)), x.getWidth(u - 1) === 2 && x.setCellFromCodepoint(u - 1, 0, 1, h)), x.setCellFromCodepoint(this._activeBuffer.x++, s, a, h), a > 0) for (; --a; ) x.setCellFromCodepoint(this._activeBuffer.x++, 0, 0, h);
    }
    this._parser.precedingJoinState = v2, this._activeBuffer.x < u && i - r5 > 0 && x.getWidth(this._activeBuffer.x) === 0 && !x.hasContent(this._activeBuffer.x) && x.setCellFromCodepoint(this._activeBuffer.x, 0, 1, h), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
  }
  registerCsiHandler(e, r5) {
    return e.final === "t" && !e.prefix && !e.intermediates ? this._parser.registerCsiHandler(e, (i) => qr(i.params[0], this._optionsService.rawOptions.windowOptions) ? r5(i) : true) : this._parser.registerCsiHandler(e, r5);
  }
  registerDcsHandler(e, r5) {
    return this._parser.registerDcsHandler(e, new He(r5));
  }
  registerEscHandler(e, r5) {
    return this._parser.registerEscHandler(e, r5);
  }
  registerOscHandler(e, r5) {
    return this._parser.registerOscHandler(e, new U(r5));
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
    if (!this._coreService.decPrivateModes.reverseWraparound) return this._restrictCursor(), this._activeBuffer.x > 0 && this._activeBuffer.x--, true;
    if (this._restrictCursor(this._bufferService.cols), this._activeBuffer.x > 0) this._activeBuffer.x--;
    else if (this._activeBuffer.x === 0 && this._activeBuffer.y > this._activeBuffer.scrollTop && this._activeBuffer.y <= this._activeBuffer.scrollBottom && this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y)?.isWrapped) {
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
  _setCursor(e, r5) {
    this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._coreService.decPrivateModes.origin ? (this._activeBuffer.x = e, this._activeBuffer.y = this._activeBuffer.scrollTop + r5) : (this._activeBuffer.x = e, this._activeBuffer.y = r5), this._restrictCursor(), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
  }
  _moveCursor(e, r5) {
    this._restrictCursor(), this._setCursor(this._activeBuffer.x + e, this._activeBuffer.y + r5);
  }
  cursorUp(e) {
    let r5 = this._activeBuffer.y - this._activeBuffer.scrollTop;
    return r5 >= 0 ? this._moveCursor(0, -Math.min(r5, e.params[0] || 1)) : this._moveCursor(0, -(e.params[0] || 1)), true;
  }
  cursorDown(e) {
    let r5 = this._activeBuffer.scrollBottom - this._activeBuffer.y;
    return r5 >= 0 ? this._moveCursor(0, Math.min(r5, e.params[0] || 1)) : this._moveCursor(0, e.params[0] || 1), true;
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
    let r5 = e.params[0];
    return r5 === 0 ? delete this._activeBuffer.tabs[this._activeBuffer.x] : r5 === 3 && (this._activeBuffer.tabs = {}), true;
  }
  cursorForwardTab(e) {
    if (this._activeBuffer.x >= this._bufferService.cols) return true;
    let r5 = e.params[0] || 1;
    for (; r5--; ) this._activeBuffer.x = this._activeBuffer.nextStop();
    return true;
  }
  cursorBackwardTab(e) {
    if (this._activeBuffer.x >= this._bufferService.cols) return true;
    let r5 = e.params[0] || 1;
    for (; r5--; ) this._activeBuffer.x = this._activeBuffer.prevStop();
    return true;
  }
  selectProtected(e) {
    let r5 = e.params[0];
    return r5 === 1 && (this._curAttrData.bg |= 536870912), (r5 === 2 || r5 === 0) && (this._curAttrData.bg &= -536870913), true;
  }
  _eraseInBufferLine(e, r5, i, s = false, a = false) {
    let l = this._activeBuffer.lines.get(this._activeBuffer.ybase + e);
    l.replaceCells(r5, i, this._activeBuffer.getNullCell(this._eraseAttrData()), a), s && (l.isWrapped = false);
  }
  _resetBufferLine(e, r5 = false) {
    let i = this._activeBuffer.lines.get(this._activeBuffer.ybase + e);
    i && (i.fill(this._activeBuffer.getNullCell(this._eraseAttrData()), r5), this._bufferService.buffer.clearMarkers(this._activeBuffer.ybase + e), i.isWrapped = false);
  }
  eraseInDisplay(e, r5 = false) {
    this._restrictCursor(this._bufferService.cols);
    let i;
    switch (e.params[0]) {
      case 0:
        for (i = this._activeBuffer.y, this._dirtyRowTracker.markDirty(i), this._eraseInBufferLine(i++, this._activeBuffer.x, this._bufferService.cols, this._activeBuffer.x === 0, r5); i < this._bufferService.rows; i++) this._resetBufferLine(i, r5);
        this._dirtyRowTracker.markDirty(i);
        break;
      case 1:
        for (i = this._activeBuffer.y, this._dirtyRowTracker.markDirty(i), this._eraseInBufferLine(i, 0, this._activeBuffer.x + 1, true, r5), this._activeBuffer.x + 1 >= this._bufferService.cols && (this._activeBuffer.lines.get(i + 1).isWrapped = false); i--; ) this._resetBufferLine(i, r5);
        this._dirtyRowTracker.markDirty(0);
        break;
      case 2:
        if (this._optionsService.rawOptions.scrollOnEraseInDisplay) {
          for (i = this._bufferService.rows, this._dirtyRowTracker.markRangeDirty(0, i - 1); i-- && !this._activeBuffer.lines.get(this._activeBuffer.ybase + i)?.getTrimmedLength(); ) ;
          for (; i >= 0; i--) this._bufferService.scroll(this._eraseAttrData());
        } else {
          for (i = this._bufferService.rows, this._dirtyRowTracker.markDirty(i - 1); i--; ) this._resetBufferLine(i, r5);
          this._dirtyRowTracker.markDirty(0);
        }
        break;
      case 3:
        let s = this._activeBuffer.lines.length - this._bufferService.rows;
        s > 0 && (this._activeBuffer.lines.trimStart(s), this._activeBuffer.ybase = Math.max(this._activeBuffer.ybase - s, 0), this._activeBuffer.ydisp = Math.max(this._activeBuffer.ydisp - s, 0), this._onScroll.fire(0));
        break;
    }
    return true;
  }
  eraseInLine(e, r5 = false) {
    switch (this._restrictCursor(this._bufferService.cols), e.params[0]) {
      case 0:
        this._eraseInBufferLine(this._activeBuffer.y, this._activeBuffer.x, this._bufferService.cols, this._activeBuffer.x === 0, r5);
        break;
      case 1:
        this._eraseInBufferLine(this._activeBuffer.y, 0, this._activeBuffer.x + 1, false, r5);
        break;
      case 2:
        this._eraseInBufferLine(this._activeBuffer.y, 0, this._bufferService.cols, true, r5);
        break;
    }
    return this._dirtyRowTracker.markDirty(this._activeBuffer.y), true;
  }
  insertLines(e) {
    this._restrictCursor();
    let r5 = e.params[0] || 1;
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let i = this._activeBuffer.ybase + this._activeBuffer.y, s = this._bufferService.rows - 1 - this._activeBuffer.scrollBottom, a = this._bufferService.rows - 1 + this._activeBuffer.ybase - s + 1;
    for (; r5--; ) this._activeBuffer.lines.splice(a - 1, 1), this._activeBuffer.lines.splice(i, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.y, this._activeBuffer.scrollBottom), this._activeBuffer.x = 0, true;
  }
  deleteLines(e) {
    this._restrictCursor();
    let r5 = e.params[0] || 1;
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let i = this._activeBuffer.ybase + this._activeBuffer.y, s;
    for (s = this._bufferService.rows - 1 - this._activeBuffer.scrollBottom, s = this._bufferService.rows - 1 + this._activeBuffer.ybase - s; r5--; ) this._activeBuffer.lines.splice(i, 1), this._activeBuffer.lines.splice(s, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.y, this._activeBuffer.scrollBottom), this._activeBuffer.x = 0, true;
  }
  insertChars(e) {
    this._restrictCursor();
    let r5 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    return r5 && (r5.insertCells(this._activeBuffer.x, e.params[0] || 1, this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
  }
  deleteChars(e) {
    this._restrictCursor();
    let r5 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    return r5 && (r5.deleteCells(this._activeBuffer.x, e.params[0] || 1, this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
  }
  scrollUp(e) {
    let r5 = e.params[0] || 1;
    for (; r5--; ) this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollTop, 1), this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollBottom, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  scrollDown(e) {
    let r5 = e.params[0] || 1;
    for (; r5--; ) this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollBottom, 1), this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollTop, 0, this._activeBuffer.getBlankLine(k2));
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  scrollLeft(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let r5 = e.params[0] || 1;
    for (let i = this._activeBuffer.scrollTop; i <= this._activeBuffer.scrollBottom; ++i) {
      let s = this._activeBuffer.lines.get(this._activeBuffer.ybase + i);
      s.deleteCells(0, r5, this._activeBuffer.getNullCell(this._eraseAttrData())), s.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  scrollRight(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let r5 = e.params[0] || 1;
    for (let i = this._activeBuffer.scrollTop; i <= this._activeBuffer.scrollBottom; ++i) {
      let s = this._activeBuffer.lines.get(this._activeBuffer.ybase + i);
      s.insertCells(0, r5, this._activeBuffer.getNullCell(this._eraseAttrData())), s.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  insertColumns(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let r5 = e.params[0] || 1;
    for (let i = this._activeBuffer.scrollTop; i <= this._activeBuffer.scrollBottom; ++i) {
      let s = this._activeBuffer.lines.get(this._activeBuffer.ybase + i);
      s.insertCells(this._activeBuffer.x, r5, this._activeBuffer.getNullCell(this._eraseAttrData())), s.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  deleteColumns(e) {
    if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
    let r5 = e.params[0] || 1;
    for (let i = this._activeBuffer.scrollTop; i <= this._activeBuffer.scrollBottom; ++i) {
      let s = this._activeBuffer.lines.get(this._activeBuffer.ybase + i);
      s.deleteCells(this._activeBuffer.x, r5, this._activeBuffer.getNullCell(this._eraseAttrData())), s.isWrapped = false;
    }
    return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
  }
  eraseChars(e) {
    this._restrictCursor();
    let r5 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
    return r5 && (r5.replaceCells(this._activeBuffer.x, this._activeBuffer.x + (e.params[0] || 1), this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
  }
  repeatPrecedingCharacter(e) {
    let r5 = this._parser.precedingJoinState;
    if (!r5) return true;
    let i = e.params[0] || 1, s = z.extractWidth(r5), a = this._activeBuffer.x - s, c = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).getString(a), u = new Uint32Array(c.length * i), m2 = 0;
    for (let h = 0; h < c.length; ) {
      let x = c.codePointAt(h) || 0;
      u[m2++] = x, h += x > 65535 ? 2 : 1;
    }
    let o = m2;
    for (let h = 1; h < i; ++h) u.copyWithin(o, 0, m2), o += m2;
    return this.print(u, 0, o), true;
  }
  sendDeviceAttributesPrimary(e) {
    return e.params[0] > 0 || (this._is("xterm") || this._is("rxvt-unicode") || this._is("screen") ? this._coreService.triggerDataEvent(P.ESC + "[?1;2c") : this._is("linux") && this._coreService.triggerDataEvent(P.ESC + "[?6c")), true;
  }
  sendDeviceAttributesSecondary(e) {
    return e.params[0] > 0 || (this._is("xterm") ? this._coreService.triggerDataEvent(P.ESC + "[>0;276;0c") : this._is("rxvt-unicode") ? this._coreService.triggerDataEvent(P.ESC + "[>85;95;0c") : this._is("linux") ? this._coreService.triggerDataEvent(e.params[0] + "c") : this._is("screen") && this._coreService.triggerDataEvent(P.ESC + "[>83;40003;0c")), true;
  }
  _is(e) {
    return (this._optionsService.rawOptions.termName + "").indexOf(e) === 0;
  }
  setMode(e) {
    for (let r5 = 0; r5 < e.length; r5++) switch (e.params[r5]) {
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
    for (let r5 = 0; r5 < e.length; r5++) switch (e.params[r5]) {
      case 1:
        this._coreService.decPrivateModes.applicationCursorKeys = true;
        break;
      case 2:
        this._charsetService.setgCharset(0, ee), this._charsetService.setgCharset(1, ee), this._charsetService.setgCharset(2, ee), this._charsetService.setgCharset(3, ee);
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
    for (let r5 = 0; r5 < e.length; r5++) switch (e.params[r5]) {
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
    for (let r5 = 0; r5 < e.length; r5++) switch (e.params[r5]) {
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
        this._bufferService.buffers.activateNormalBuffer(), e.params[r5] === 1049 && this.restoreCursor(), this._coreService.isCursorInitialized = true, this._onRequestRefreshRows.fire(void 0), this._onRequestSyncScrollBar.fire();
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
  requestMode(e, r5) {
    let i;
    ((E2) => (E2[E2.NOT_RECOGNIZED = 0] = "NOT_RECOGNIZED", E2[E2.SET = 1] = "SET", E2[E2.RESET = 2] = "RESET", E2[E2.PERMANENTLY_SET = 3] = "PERMANENTLY_SET", E2[E2.PERMANENTLY_RESET = 4] = "PERMANENTLY_RESET"))(i ||= {});
    let s = this._coreService.decPrivateModes, { activeProtocol: a, activeEncoding: l } = this._coreMouseService, c = this._coreService, { buffers: u, cols: m2 } = this._bufferService, { active: o, alt: h } = u, x = this._optionsService.rawOptions, v2 = (R, w2) => (c.triggerDataEvent(`${P.ESC}[${r5 ? "" : "?"}${R};${w2}$y`), true), _2 = (R) => R ? 1 : 2, d = e.params[0];
    return r5 ? d === 2 ? v2(d, 4) : d === 4 ? v2(d, _2(c.modes.insertMode)) : d === 12 ? v2(d, 3) : d === 20 ? v2(d, _2(x.convertEol)) : v2(d, 0) : d === 1 ? v2(d, _2(s.applicationCursorKeys)) : d === 3 ? v2(d, x.windowOptions.setWinLines ? m2 === 80 ? 2 : m2 === 132 ? 1 : 0 : 0) : d === 6 ? v2(d, _2(s.origin)) : d === 7 ? v2(d, _2(s.wraparound)) : d === 8 ? v2(d, 3) : d === 9 ? v2(d, _2(a === "X10")) : d === 12 ? v2(d, _2(x.cursorBlink)) : d === 25 ? v2(d, _2(!c.isCursorHidden)) : d === 45 ? v2(d, _2(s.reverseWraparound)) : d === 66 ? v2(d, _2(s.applicationKeypad)) : d === 67 ? v2(d, 4) : d === 1e3 ? v2(d, _2(a === "VT200")) : d === 1002 ? v2(d, _2(a === "DRAG")) : d === 1003 ? v2(d, _2(a === "ANY")) : d === 1004 ? v2(d, _2(s.sendFocus)) : d === 1005 ? v2(d, 4) : d === 1006 ? v2(d, _2(l === "SGR")) : d === 1015 ? v2(d, 4) : d === 1016 ? v2(d, _2(l === "SGR_PIXELS")) : d === 1048 ? v2(d, 1) : d === 47 || d === 1047 || d === 1049 ? v2(d, _2(o === h)) : d === 2004 ? v2(d, _2(s.bracketedPasteMode)) : d === 2026 ? v2(d, _2(s.synchronizedOutput)) : v2(d, 0);
  }
  _updateAttrColor(e, r5, i, s, a) {
    return r5 === 2 ? (e |= 50331648, e &= -16777216, e |= te2.fromColorRGB([i, s, a])) : r5 === 5 && (e &= -50331904, e |= 33554432 | i & 255), e;
  }
  _extractColor(e, r5, i) {
    let s = [0, 0, -1, 0, 0, 0], a = 0, l = 0;
    do {
      if (s[l + a] = e.params[r5 + l], e.hasSubParams(r5 + l)) {
        let c = e.getSubParams(r5 + l), u = 0;
        do
          s[1] === 5 && (a = 1), s[l + u + 1 + a] = c[u];
        while (++u < c.length && u + l + 1 + a < s.length);
        break;
      }
      if (s[1] === 5 && l + a >= 2 || s[1] === 2 && l + a >= 5) break;
      s[1] && (a = 1);
    } while (++l + r5 < e.length && l + a < s.length);
    for (let c = 2; c < s.length; ++c) s[c] === -1 && (s[c] = 0);
    switch (s[0]) {
      case 38:
        i.fg = this._updateAttrColor(i.fg, s[1], s[3], s[4], s[5]);
        break;
      case 48:
        i.bg = this._updateAttrColor(i.bg, s[1], s[3], s[4], s[5]);
        break;
      case 58:
        i.extended = i.extended.clone(), i.extended.underlineColor = this._updateAttrColor(i.extended.underlineColor, s[1], s[3], s[4], s[5]);
    }
    return l;
  }
  _processUnderline(e, r5) {
    r5.extended = r5.extended.clone(), (!~e || e > 5) && (e = 1), r5.extended.underlineStyle = e, r5.fg |= 268435456, e === 0 && (r5.fg &= -268435457), r5.updateExtended();
  }
  _processSGR0(e) {
    e.fg = k2.fg, e.bg = k2.bg, e.extended = e.extended.clone(), e.extended.underlineStyle = 0, e.extended.underlineColor &= -67108864, e.updateExtended();
  }
  charAttributes(e) {
    if (e.length === 1 && e.params[0] === 0) return this._processSGR0(this._curAttrData), true;
    let r5 = e.length, i, s = this._curAttrData;
    for (let a = 0; a < r5; a++) i = e.params[a], i >= 30 && i <= 37 ? (s.fg &= -50331904, s.fg |= 16777216 | i - 30) : i >= 40 && i <= 47 ? (s.bg &= -50331904, s.bg |= 16777216 | i - 40) : i >= 90 && i <= 97 ? (s.fg &= -50331904, s.fg |= 16777216 | i - 90 | 8) : i >= 100 && i <= 107 ? (s.bg &= -50331904, s.bg |= 16777216 | i - 100 | 8) : i === 0 ? this._processSGR0(s) : i === 1 ? s.fg |= 134217728 : i === 3 ? s.bg |= 67108864 : i === 4 ? (s.fg |= 268435456, this._processUnderline(e.hasSubParams(a) ? e.getSubParams(a)[0] : 1, s)) : i === 5 ? s.fg |= 536870912 : i === 7 ? s.fg |= 67108864 : i === 8 ? s.fg |= 1073741824 : i === 9 ? s.fg |= 2147483648 : i === 2 ? s.bg |= 134217728 : i === 21 ? this._processUnderline(2, s) : i === 22 ? (s.fg &= -134217729, s.bg &= -134217729) : i === 23 ? s.bg &= -67108865 : i === 24 ? (s.fg &= -268435457, this._processUnderline(0, s)) : i === 25 ? s.fg &= -536870913 : i === 27 ? s.fg &= -67108865 : i === 28 ? s.fg &= -1073741825 : i === 29 ? s.fg &= 2147483647 : i === 39 ? (s.fg &= -67108864, s.fg |= k2.fg & 16777215) : i === 49 ? (s.bg &= -67108864, s.bg |= k2.bg & 16777215) : i === 38 || i === 48 || i === 58 ? a += this._extractColor(e, a, s) : i === 53 ? s.bg |= 1073741824 : i === 55 ? s.bg &= -1073741825 : i === 59 ? (s.extended = s.extended.clone(), s.extended.underlineColor = -1, s.updateExtended()) : i === 100 ? (s.fg &= -67108864, s.fg |= k2.fg & 16777215, s.bg &= -67108864, s.bg |= k2.bg & 16777215) : this._logService.debug("Unknown SGR attribute: %d.", i);
    return true;
  }
  deviceStatus(e) {
    switch (e.params[0]) {
      case 5:
        this._coreService.triggerDataEvent(`${P.ESC}[0n`);
        break;
      case 6:
        let r5 = this._activeBuffer.y + 1, i = this._activeBuffer.x + 1;
        this._coreService.triggerDataEvent(`${P.ESC}[${r5};${i}R`);
        break;
    }
    return true;
  }
  deviceStatusPrivate(e) {
    switch (e.params[0]) {
      case 6:
        let r5 = this._activeBuffer.y + 1, i = this._activeBuffer.x + 1;
        this._coreService.triggerDataEvent(`${P.ESC}[?${r5};${i}R`);
        break;
    }
    return true;
  }
  softReset(e) {
    return this._coreService.isCursorHidden = false, this._onRequestSyncScrollBar.fire(), this._activeBuffer.scrollTop = 0, this._activeBuffer.scrollBottom = this._bufferService.rows - 1, this._curAttrData = k2.clone(), this._coreService.reset(), this._charsetService.reset(), this._activeBuffer.savedX = 0, this._activeBuffer.savedY = this._activeBuffer.ybase, this._activeBuffer.savedCurAttrData.fg = this._curAttrData.fg, this._activeBuffer.savedCurAttrData.bg = this._curAttrData.bg, this._activeBuffer.savedCharset = this._charsetService.charset, this._coreService.decPrivateModes.origin = false, true;
  }
  setCursorStyle(e) {
    let r5 = e.length === 0 ? 1 : e.params[0];
    if (r5 === 0) this._coreService.decPrivateModes.cursorStyle = void 0, this._coreService.decPrivateModes.cursorBlink = void 0;
    else {
      switch (r5) {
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
      let i = r5 % 2 === 1;
      this._coreService.decPrivateModes.cursorBlink = i;
    }
    return true;
  }
  setScrollRegion(e) {
    let r5 = e.params[0] || 1, i;
    return (e.length < 2 || (i = e.params[1]) > this._bufferService.rows || i === 0) && (i = this._bufferService.rows), i > r5 && (this._activeBuffer.scrollTop = r5 - 1, this._activeBuffer.scrollBottom = i - 1, this._setCursor(0, 0)), true;
  }
  windowOptions(e) {
    if (!qr(e.params[0], this._optionsService.rawOptions.windowOptions)) return true;
    let r5 = e.length > 1 ? e.params[1] : 0;
    switch (e.params[0]) {
      case 14:
        r5 !== 2 && this._onRequestWindowsOptionsReport.fire(0);
        break;
      case 16:
        this._onRequestWindowsOptionsReport.fire(1);
        break;
      case 18:
        this._bufferService && this._coreService.triggerDataEvent(`${P.ESC}[8;${this._bufferService.rows};${this._bufferService.cols}t`);
        break;
      case 22:
        (r5 === 0 || r5 === 2) && (this._windowTitleStack.push(this._windowTitle), this._windowTitleStack.length > zr && this._windowTitleStack.shift()), (r5 === 0 || r5 === 1) && (this._iconNameStack.push(this._iconName), this._iconNameStack.length > zr && this._iconNameStack.shift());
        break;
      case 23:
        (r5 === 0 || r5 === 2) && this._windowTitleStack.length && this.setTitle(this._windowTitleStack.pop()), (r5 === 0 || r5 === 1) && this._iconNameStack.length && this.setIconName(this._iconNameStack.pop());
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
    let r5 = [], i = e.split(";");
    for (; i.length > 1; ) {
      let s = i.shift(), a = i.shift();
      if (/^\d+$/.exec(s)) {
        let l = parseInt(s);
        if (Xr(l)) if (a === "?") r5.push({ type: 0, index: l });
        else {
          let c = sr(a);
          c && r5.push({ type: 1, index: l, color: c });
        }
      }
    }
    return r5.length && this._onColor.fire(r5), true;
  }
  setHyperlink(e) {
    let r5 = e.indexOf(";");
    if (r5 === -1) return true;
    let i = e.slice(0, r5).trim(), s = e.slice(r5 + 1);
    return s ? this._createHyperlink(i, s) : i.trim() ? false : this._finishHyperlink();
  }
  _createHyperlink(e, r5) {
    this._getCurrentLinkId() && this._finishHyperlink();
    let i = e.split(":"), s, a = i.findIndex((l) => l.startsWith("id="));
    return a !== -1 && (s = i[a].slice(3) || void 0), this._curAttrData.extended = this._curAttrData.extended.clone(), this._curAttrData.extended.urlId = this._oscLinkService.registerLink({ id: s, uri: r5 }), this._curAttrData.updateExtended(), true;
  }
  _finishHyperlink() {
    return this._curAttrData.extended = this._curAttrData.extended.clone(), this._curAttrData.extended.urlId = 0, this._curAttrData.updateExtended(), true;
  }
  _setOrReportSpecialColor(e, r5) {
    let i = e.split(";");
    for (let s = 0; s < i.length && !(r5 >= this._specialColors.length); ++s, ++r5) if (i[s] === "?") this._onColor.fire([{ type: 0, index: this._specialColors[r5] }]);
    else {
      let a = sr(i[s]);
      a && this._onColor.fire([{ type: 1, index: this._specialColors[r5], color: a }]);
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
    let r5 = [], i = e.split(";");
    for (let s = 0; s < i.length; ++s) if (/^\d+$/.exec(i[s])) {
      let a = parseInt(i[s]);
      Xr(a) && r5.push({ type: 2, index: a });
    }
    return r5.length && this._onColor.fire(r5), true;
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
    return this._charsetService.setgLevel(0), this._charsetService.setgCharset(0, ee), true;
  }
  selectCharset(e) {
    return e.length !== 2 ? (this.selectDefaultCharset(), true) : (e[0] === "/" || this._charsetService.setgCharset(wi[e[0]], B[e[1]] || ee), true);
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
    this._curAttrData = k2.clone(), this._eraseAttrDataInternal = k2.clone();
  }
  _eraseAttrData() {
    return this._eraseAttrDataInternal.bg &= -67108864, this._eraseAttrDataInternal.bg |= this._curAttrData.bg & 67108863, this._eraseAttrDataInternal;
  }
  setgLevel(e) {
    return this._charsetService.setgLevel(e), true;
  }
  screenAlignmentPattern() {
    let e = new G2();
    e.content = 1 << 22 | 69, e.fg = this._curAttrData.fg, e.bg = this._curAttrData.bg, this._setCursor(0, 0);
    for (let r5 = 0; r5 < this._bufferService.rows; ++r5) {
      let i = this._activeBuffer.ybase + this._activeBuffer.y + r5, s = this._activeBuffer.lines.get(i);
      s && (s.fill(e), s.isWrapped = false);
    }
    return this._dirtyRowTracker.markAllDirty(), this._setCursor(0, 0), true;
  }
  requestStatusString(e, r5) {
    let i = (c) => (this._coreService.triggerDataEvent(`${P.ESC}${c}${P.ESC}\\`), true), s = this._bufferService.buffer, a = this._optionsService.rawOptions, l = { block: 2, underline: 4, bar: 6 };
    return i(e === '"q' ? `P1$r${this._curAttrData.isProtected() ? 1 : 0}"q` : e === '"p' ? 'P1$r61;1"p' : e === "r" ? `P1$r${s.scrollTop + 1};${s.scrollBottom + 1}r` : e === "m" ? "P1$r0m" : e === " q" ? `P1$r${l[a.cursorStyle] - (a.cursorBlink ? 1 : 0)} q` : "P0$r");
  }
  markRangeDirty(e, r5) {
    this._dirtyRowTracker.markRangeDirty(e, r5);
  }
}, Fe2 = class {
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
    t > e && (jr = t, t = e, e = jr), t < this.start && (this.start = t), e > this.end && (this.end = e);
  }
  markAllDirty() {
    this.markRangeDirty(0, this._bufferService.rows - 1);
  }
};
Fe2 = K([F(0, X)], Fe2);
function Xr(n10) {
  return 0 <= n10 && n10 < 256;
}
var Pi = 5e7, Yr = 12, ki = 50, Dt = class extends A {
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
    this._onWriteParsed = this._register(new S2());
    this.onWriteParsed = this._onWriteParsed.event;
  }
  handleUserInput() {
    this._didUserInput = true;
  }
  writeSync(e, r5) {
    if (r5 !== void 0 && this._syncCalls > r5) {
      this._syncCalls = 0;
      return;
    }
    if (this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(void 0), this._syncCalls++, this._isSyncWriting) return;
    this._isSyncWriting = true;
    let i;
    for (; i = this._writeBuffer.shift(); ) {
      this._action(i);
      let s = this._callbacks.shift();
      s && s();
    }
    this._pendingData = 0, this._bufferOffset = 2147483647, this._isSyncWriting = false, this._syncCalls = 0;
  }
  write(e, r5) {
    if (this._pendingData > Pi) throw new Error("write data discarded, use flow control to avoid losing data");
    if (!this._writeBuffer.length) {
      if (this._bufferOffset = 0, this._didUserInput) {
        this._didUserInput = false, this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(r5), this._innerWrite();
        return;
      }
      setTimeout(() => this._innerWrite());
    }
    this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(r5);
  }
  _innerWrite(e = 0, r5 = true) {
    let i = e || performance.now();
    for (; this._writeBuffer.length > this._bufferOffset; ) {
      let s = this._writeBuffer[this._bufferOffset], a = this._action(s, r5);
      if (a) {
        let c = (u) => performance.now() - i >= Yr ? setTimeout(() => this._innerWrite(0, u)) : this._innerWrite(i, u);
        a.catch((u) => (queueMicrotask(() => {
          throw u;
        }), Promise.resolve(false))).then(c);
        return;
      }
      let l = this._callbacks[this._bufferOffset];
      if (l && l(), this._bufferOffset++, this._pendingData -= s.length, performance.now() - i >= Yr) break;
    }
    this._writeBuffer.length > this._bufferOffset ? (this._bufferOffset > ki && (this._writeBuffer = this._writeBuffer.slice(this._bufferOffset), this._callbacks = this._callbacks.slice(this._bufferOffset), this._bufferOffset = 0), setTimeout(() => this._innerWrite())) : (this._writeBuffer.length = 0, this._callbacks.length = 0, this._pendingData = 0, this._bufferOffset = 0), this._onWriteParsed.fire();
  }
};
var Ee = class {
  constructor(t) {
    this._bufferService = t;
    this._nextId = 1;
    this._entriesWithId = /* @__PURE__ */ new Map();
    this._dataByLinkId = /* @__PURE__ */ new Map();
  }
  registerLink(t) {
    let e = this._bufferService.buffer;
    if (t.id === void 0) {
      let c = e.addMarker(e.ybase + e.y), u = { data: t, id: this._nextId++, lines: [c] };
      return c.onDispose(() => this._removeMarkerFromLink(u, c)), this._dataByLinkId.set(u.id, u), u.id;
    }
    let r5 = t, i = this._getEntryIdKey(r5), s = this._entriesWithId.get(i);
    if (s) return this.addLineToLink(s.id, e.ybase + e.y), s.id;
    let a = e.addMarker(e.ybase + e.y), l = { id: this._nextId++, key: this._getEntryIdKey(r5), data: r5, lines: [a] };
    return a.onDispose(() => this._removeMarkerFromLink(l, a)), this._entriesWithId.set(l.key, l), this._dataByLinkId.set(l.id, l), l.id;
  }
  addLineToLink(t, e) {
    let r5 = this._dataByLinkId.get(t);
    if (r5 && r5.lines.every((i) => i.line !== e)) {
      let i = this._bufferService.buffer.addMarker(e);
      r5.lines.push(i), i.onDispose(() => this._removeMarkerFromLink(r5, i));
    }
  }
  getLinkData(t) {
    return this._dataByLinkId.get(t)?.data;
  }
  _getEntryIdKey(t) {
    return `${t.id};;${t.uri}`;
  }
  _removeMarkerFromLink(t, e) {
    let r5 = t.lines.indexOf(e);
    r5 !== -1 && (t.lines.splice(r5, 1), t.lines.length === 0 && (t.data.id !== void 0 && this._entriesWithId.delete(t.key), this._dataByLinkId.delete(t.id)));
  }
};
Ee = K([F(0, X)], Ee);
var Qr = false, At = class extends A {
  constructor(e) {
    super();
    this._windowsWrappingHeuristics = this._register(new Je());
    this._onBinary = this._register(new S2());
    this.onBinary = this._onBinary.event;
    this._onData = this._register(new S2());
    this.onData = this._onData.event;
    this._onLineFeed = this._register(new S2());
    this.onLineFeed = this._onLineFeed.event;
    this._onResize = this._register(new S2());
    this.onResize = this._onResize.event;
    this._onWriteParsed = this._register(new S2());
    this.onWriteParsed = this._onWriteParsed.event;
    this._onScroll = this._register(new S2());
    this._instantiationService = new ft(), this.optionsService = this._register(new It(e)), this._instantiationService.setService(Y, this.optionsService), this._bufferService = this._register(this._instantiationService.createInstance(ve)), this._instantiationService.setService(X, this._bufferService), this._logService = this._register(this._instantiationService.createInstance(_e)), this._instantiationService.setService(ht, this._logService), this.coreService = this._register(this._instantiationService.createInstance(xe)), this._instantiationService.setService(dt, this.coreService), this.coreMouseService = this._register(this._instantiationService.createInstance(Te)), this._instantiationService.setService(Dr, this.coreMouseService), this.unicodeService = this._register(this._instantiationService.createInstance(z)), this._instantiationService.setService(wr, this.unicodeService), this._charsetService = this._instantiationService.createInstance(Tt), this._instantiationService.setService(Ar, this._charsetService), this._oscLinkService = this._instantiationService.createInstance(Ee), this._instantiationService.setService(Rr, this._oscLinkService), this._inputHandler = this._register(new Ct(this._bufferService, this._charsetService, this.coreService, this._logService, this.optionsService, this._oscLinkService, this.coreMouseService, this.unicodeService)), this._register(V.forward(this._inputHandler.onLineFeed, this._onLineFeed)), this._register(this._inputHandler), this._register(V.forward(this._bufferService.onResize, this._onResize)), this._register(V.forward(this.coreService.onData, this._onData)), this._register(V.forward(this.coreService.onBinary, this._onBinary)), this._register(this.coreService.onRequestScrollToBottom(() => this.scrollToBottom(true))), this._register(this.coreService.onUserInput(() => this._writeBuffer.handleUserInput())), this._register(this.optionsService.onMultipleOptionChange(["windowsMode", "windowsPty"], () => this._handleWindowsPtyOptionChange())), this._register(this._bufferService.onScroll(() => {
      this._onScroll.fire({ position: this._bufferService.buffer.ydisp }), this._inputHandler.markRangeDirty(this._bufferService.buffer.scrollTop, this._bufferService.buffer.scrollBottom);
    })), this._writeBuffer = this._register(new Dt((r5, i) => this._inputHandler.parse(r5, i))), this._register(V.forward(this._writeBuffer.onWriteParsed, this._onWriteParsed));
  }
  get onScroll() {
    return this._onScrollApi || (this._onScrollApi = this._register(new S2()), this._onScroll.event((e) => {
      this._onScrollApi?.fire(e.position);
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
    for (let r5 in e) this.optionsService.options[r5] = e[r5];
  }
  write(e, r5) {
    this._writeBuffer.write(e, r5);
  }
  writeSync(e, r5) {
    this._logService.logLevel <= 3 && !Qr && (this._logService.warn("writeSync is unreliable and will be removed soon."), Qr = true), this._writeBuffer.writeSync(e, r5);
  }
  input(e, r5 = true) {
    this.coreService.triggerDataEvent(e, r5);
  }
  resize(e, r5) {
    isNaN(e) || isNaN(r5) || (e = Math.max(e, Yt), r5 = Math.max(r5, Qt), this._bufferService.resize(e, r5));
  }
  scroll(e, r5 = false) {
    this._bufferService.scroll(e, r5);
  }
  scrollLines(e, r5) {
    this._bufferService.scrollLines(e, r5);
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
    let r5 = e - this._bufferService.buffer.ydisp;
    r5 !== 0 && this.scrollLines(r5);
  }
  registerEscHandler(e, r5) {
    return this._inputHandler.registerEscHandler(e, r5);
  }
  registerDcsHandler(e, r5) {
    return this._inputHandler.registerDcsHandler(e, r5);
  }
  registerCsiHandler(e, r5) {
    return this._inputHandler.registerCsiHandler(e, r5);
  }
  registerOscHandler(e, r5) {
    return this._inputHandler.registerOscHandler(e, r5);
  }
  _setup() {
    this._handleWindowsPtyOptionChange();
  }
  reset() {
    this._inputHandler.reset(), this._bufferService.reset(), this._charsetService.reset(), this.coreService.reset(), this.coreMouseService.reset();
  }
  _handleWindowsPtyOptionChange() {
    let e = false, r5 = this.optionsService.rawOptions.windowsPty;
    r5 && r5.buildNumber !== void 0 && r5.buildNumber !== void 0 ? e = r5.backend === "conpty" && r5.buildNumber < 21376 : this.optionsService.rawOptions.windowsMode && (e = true), e ? this._enableWindowsWrappingHeuristics() : this._windowsWrappingHeuristics.clear();
  }
  _enableWindowsWrappingHeuristics() {
    if (!this._windowsWrappingHeuristics.value) {
      let e = [];
      e.push(this.onLineFeed(tr.bind(null, this._bufferService))), e.push(this.registerCsiHandler({ final: "H" }, () => (tr(this._bufferService), false))), this._windowsWrappingHeuristics.value = J(() => {
        for (let r5 of e) r5.dispose();
      });
    }
  }
};
var Ot = class extends At {
  constructor(e = {}) {
    super(e);
    this._onBell = this._register(new S2());
    this.onBell = this._onBell.event;
    this._onCursorMove = this._register(new S2());
    this.onCursorMove = this._onCursorMove.event;
    this._onTitleChange = this._register(new S2());
    this.onTitleChange = this._onTitleChange.event;
    this._onA11yCharEmitter = this._register(new S2());
    this.onA11yChar = this._onA11yCharEmitter.event;
    this._onA11yTabEmitter = this._register(new S2());
    this.onA11yTab = this._onA11yTabEmitter.event;
    this._setup(), this._register(this._inputHandler.onRequestBell(() => this.bell())), this._register(this._inputHandler.onRequestReset(() => this.reset())), this._register(V.forward(this._inputHandler.onCursorMove, this._onCursorMove)), this._register(V.forward(this._inputHandler.onTitleChange, this._onTitleChange)), this._register(V.forward(this._inputHandler.onA11yChar, this._onA11yCharEmitter)), this._register(V.forward(this._inputHandler.onA11yTab, this._onA11yTabEmitter));
  }
  get buffer() {
    return this.buffers.active;
  }
  get markers() {
    return this.buffer.markers;
  }
  addMarker(e) {
    if (this.buffer === this.buffers.normal) return this.buffer.addMarker(this.buffer.ybase + this.buffer.y + e);
  }
  bell() {
    this._onBell.fire();
  }
  input(e, r5 = true) {
    this.coreService.triggerDataEvent(e, r5);
  }
  resize(e, r5) {
    e === this.cols && r5 === this.rows || super.resize(e, r5);
  }
  clear() {
    if (!(this.buffer.ybase === 0 && this.buffer.y === 0)) {
      this.buffer.lines.set(0, this.buffer.lines.get(this.buffer.ybase + this.buffer.y)), this.buffer.lines.length = 1, this.buffer.ydisp = 0, this.buffer.ybase = 0, this.buffer.y = 0;
      for (let e = 1; e < this.rows; e++) this.buffer.lines.push(this.buffer.getBlankLine(k2));
      this._onScroll.fire({ position: this.buffer.ydisp });
    }
  }
  reset() {
    this.options.rows = this.rows, this.options.cols = this.cols, this._setup(), super.reset();
  }
};
var Rt = class {
  constructor() {
    this._addons = [];
  }
  dispose() {
    for (let t = this._addons.length - 1; t >= 0; t--) this._addons[t].instance.dispose();
  }
  loadAddon(t, e) {
    let r5 = { instance: e, dispose: e.dispose, isDisposed: false };
    this._addons.push(r5), e.dispose = () => this._wrappedAddonDispose(r5), e.activate(t);
  }
  _wrappedAddonDispose(t) {
    if (t.isDisposed) return;
    let e = -1;
    for (let r5 = 0; r5 < this._addons.length; r5++) if (this._addons[r5] === t) {
      e = r5;
      break;
    }
    if (e === -1) throw new Error("Could not dispose an addon that has not been loaded");
    t.isDisposed = true, t.dispose.apply(t.instance), this._addons.splice(e, 1);
  }
};
var Bi = ["cols", "rows"], Jr = class extends A {
  constructor(t) {
    super(), this._core = this._register(new Ot(t)), this._addonManager = this._register(new Rt()), this._publicOptions = { ...this._core.options };
    let e = (i) => this._core.options[i], r5 = (i, s) => {
      this._checkReadonlyOptions(i), this._core.options[i] = s;
    };
    for (let i in this._core.options) {
      Object.defineProperty(this._publicOptions, i, { get: () => this._core.options[i], set: (a) => {
        this._checkReadonlyOptions(i), this._core.options[i] = a;
      } });
      let s = { get: e.bind(this, i), set: r5.bind(this, i) };
      Object.defineProperty(this._publicOptions, i, s);
    }
  }
  _checkReadonlyOptions(t) {
    if (Bi.includes(t)) throw new Error(`Option "${t}" can only be set in the constructor`);
  }
  _checkProposedApi() {
    if (!this._core.optionsService.options.allowProposedApi) throw new Error("You must set the allowProposedApi option to true to use proposed API");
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
  get onLineFeed() {
    return this._core.onLineFeed;
  }
  get onResize() {
    return this._core.onResize;
  }
  get onScroll() {
    return this._core.onScroll;
  }
  get onTitleChange() {
    return this._core.onTitleChange;
  }
  get onWriteParsed() {
    return this._core.onWriteParsed;
  }
  get parser() {
    return this._checkProposedApi(), this._parser || (this._parser = new lt(this._core)), this._parser;
  }
  get unicode() {
    return this._checkProposedApi(), new ct(this._core);
  }
  get rows() {
    return this._core.rows;
  }
  get cols() {
    return this._core.cols;
  }
  get buffer() {
    return this._checkProposedApi(), this._buffer || (this._buffer = this._register(new at(this._core))), this._buffer;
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
  input(t, e = true) {
    this._core.input(t, e);
  }
  resize(t, e) {
    this._verifyIntegers(t, e), this._core.resize(t, e);
  }
  registerMarker(t = 0) {
    return this._checkProposedApi(), this._verifyIntegers(t), this._core.addMarker(t);
  }
  addMarker(t) {
    return this.registerMarker(t);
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
  reset() {
    this._core.reset();
  }
  loadAddon(t) {
    this._addonManager.loadAddon(this, t);
  }
  _verifyIntegers(...t) {
    for (let e of t) if (e === 1 / 0 || isNaN(e) || e % 1 !== 0) throw new Error("This API only accepts integers");
  }
};
class OutputLog {
  constructor(max) {
    this.max = max;
  }
  chunks = [];
  /** Offset of the first character still here. */
  start = 0;
  /** Offset after the last one: how much was ever printed. */
  end = 0;
  push(data) {
    this.chunks.push(data);
    this.end += data.length;
    let drop = 0;
    let start = this.start;
    while (drop < this.chunks.length - 1 && this.end - start > this.max) start += this.chunks[drop++].length;
    if (drop) this.chunks = this.chunks.slice(drop);
    this.start = start;
  }
  /** Everything after `from`, or undefined when that is no longer all here (or never was). */
  since(from) {
    if (from < this.start || from > this.end) return void 0;
    let at2 = this.end;
    let i = this.chunks.length;
    while (i > 0 && at2 > from) at2 -= this.chunks[--i].length;
    return this.chunks.slice(i).join("").slice(from - at2);
  }
}
const LOG_CHARS = 512 * 1024;
const PAUSE_AT = 1024 * 1024;
const RESUME_AT = 256 * 1024;
const PARTIAL_CHARS = 64 * 1024;
const TOO_SOON_MS = 1500;
const KILL_GRACE_MS = 2e3;
const INFO_MS = 100;
const CWD_CHARS = 32 * 1024;
class Session {
  constructor(opts) {
    this.opts = opts;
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
      createdAt: Date.now()
    };
    this.screen = new Jr({
      cols,
      rows,
      scrollback: opts.scrollback,
      allowProposedApi: true,
      ...opts.windowsBuild ? { windowsPty: { backend: "conpty", buildNumber: opts.windowsBuild } } : {}
    });
    this.screen.loadAddon(this.serializer);
    this.screen.loadAddon(new Ke$1());
    this.screen.unicode.activeVersion = "11";
    this.screen.onData((answer) => this.pty?.write(answer));
    this.screen.onBell(() => opts.events.bell(this));
    this.screen.onTitleChange((title) => this.setTitle(title));
    for (const [osc, key] of [[10, "fg"], [11, "bg"], [12, "cursor"]]) {
      this.screen.parser.registerOscHandler(osc, (data) => {
        const color = data === "?" ? rgbReply(opts.colors()?.[key]) : void 0;
        if (color) this.pty?.write(`\x1B]${osc};${color}\x1B\\`);
        return data === "?";
      });
    }
    this.screen.parser.registerOscHandler(52, (data) => {
      const base64 = data.slice(data.indexOf(";") + 1);
      if (base64 !== "?") opts.events.copy(this, base64);
      return true;
    });
    this.screen.parser.registerOscHandler(7, (data) => this.setCwd(cwdFromUrl(data)));
    this.screen.parser.registerOscHandler(9, (data) => this.setCwd(/^9;"?([^"]+)"?$/.exec(data)?.[1]));
    this.start();
  }
  info;
  log = new OutputLog(LOG_CHARS);
  screen;
  serializer = new D();
  pty;
  unparsed = 0;
  /** An escape sequence of which only the start has been printed so far. */
  partial = "";
  /** A screen as of an offset before this is not to be built on: it was cleared since. */
  clearedAt = 0;
  paused = false;
  startedAt = 0;
  closed = false;
  finished = false;
  telling;
  /** The last input taken from each page, so that one sent again is not typed again. */
  seen = /* @__PURE__ */ new Map();
  start() {
    const { shell, pty, env, cwd } = this.opts;
    this.startedAt = Date.now();
    this.info.status = "running";
    delete this.info.exitCode;
    delete this.info.error;
    let child;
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
      if (this.pty === child && !this.finished) this.feed(data);
    });
    child.onExit((e) => {
      const exitCode = e.signal ? 128 + e.signal : e.exitCode;
      release(child, this.closed);
      if (this.pty !== child) return;
      this.pty = void 0;
      this.info.status = "exited";
      this.info.exitCode = exitCode;
      if (this.closed || exitCode === 0 && Date.now() - this.startedAt > TOO_SOON_MS) this.finish();
      else this.opts.events.info(this);
    });
    child._agent?.onError?.((err) => {
      if (this.finished || this.pty && this.pty !== child) return;
      this.info.error = err.message;
      this.opts.events.info(this);
    });
    child.on?.("error", (err) => {
      if (err.code !== "EIO" && err.code !== "EAGAIN") this.info.error = err.message;
    });
  }
  feed(data) {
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
  follow(data) {
    if (coreOf(this.screen)._inputHandler._parser.currentState === GROUND) return void (this.partial = "");
    const start = lastStart(data);
    if (start >= 0) this.partial = data.slice(start);
    else if (this.partial) this.partial += data;
    if (this.partial.length > PARTIAL_CHARS) this.partial = "";
  }
  /** The screen as of now: what was printed up to here, and nothing after. */
  snapshot() {
    const offset = this.log.end;
    return new Promise(
      (resolve) => (
        // An empty write is called back in turn, once everything before it is on the screen.
        this.screen.write(
          "",
          () => resolve({
            data: serialized(this.screen, this.serializer) + unserialized(this.screen) + this.partial,
            offset,
            cols: this.screen.cols,
            rows: this.screen.rows
          })
        )
      )
    );
  }
  /** `seq` rises with each send from one `page`. A send that was answered but never heard is made again. */
  input(data, page, seq) {
    if (seq <= (this.seen.get(page) ?? 0)) return;
    this.seen.delete(page);
    this.seen.set(page, seq);
    if (this.seen.size > 64) this.seen.delete(this.seen.keys().next().value);
    this.pty?.write(data);
  }
  resize(cols, rows) {
    if (cols === this.info.cols && rows === this.info.rows) return;
    this.info.cols = cols;
    this.info.rows = rows;
    try {
      this.pty?.resize(cols, rows);
    } catch {
    }
    this.screen.write("", () => this.screen.resize(cols, rows));
    this.opts.events.resized(this);
  }
  rename(name) {
    if (name) this.info.name = name;
    else delete this.info.name;
    this.opts.events.info(this);
  }
  /** Forget the scrollback and all but the prompt's line, here as in every view. */
  clear() {
    this.screen.write("", () => this.screen.clear());
    this.log.push("\0");
    this.clearedAt = this.log.end;
    if (process.platform === "win32") this.pty?.clear();
  }
  restart() {
    if (this.info.status !== "exited" || this.closed) return;
    this.feed("\x1B[?1049l\x1B[?1000;1002;1003;1006;2004l\x1B[?25h\x1B[!p\x1B[0m\r\n");
    this.start();
    this.opts.events.info(this);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    const child = this.pty;
    if (!child) return this.finish();
    try {
      child.kill();
    } catch {
    }
    if (process.platform !== "win32") {
      setTimeout(() => {
        try {
          if (this.pty === child) child.kill("SIGKILL");
        } catch {
        }
      }, KILL_GRACE_MS).unref();
    }
    this.finish();
  }
  finish() {
    if (this.finished) return;
    this.finished = true;
    clearTimeout(this.telling);
    this.opts.events.gone(this);
    this.screen.dispose();
  }
  setTitle(title) {
    const next = title.slice(0, 200);
    if (next === this.info.title) return;
    this.info.title = next;
    this.tellSoon();
  }
  setCwd(cwd) {
    if (!cwd || /^[\\/]{2}/.test(cwd) || cwd.length > CWD_CHARS) return true;
    if (this.info.shellKind !== "linux" && cwd !== this.info.cwd) {
      this.info.cwd = cwd;
      this.tellSoon();
    }
    return true;
  }
  tellSoon() {
    this.telling ??= setTimeout(() => {
      this.telling = void 0;
      this.opts.events.info(this);
    }, INFO_MS);
  }
}
const coreOf = (screen) => screen._core;
const GROUND = 0;
function lastStart(data) {
  let i = data.length - 1;
  while (i >= 0 && !"\x1B".includes(data[i])) i--;
  return i;
}
function serialized(screen, serializer) {
  const { normal, alt } = coreOf(screen).buffers;
  const cut = [];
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
function unserialized(screen) {
  const { coreService, coreMouseService, buffer } = coreOf(screen);
  const { cursorStyle, cursorBlink } = coreService.decPrivateModes;
  const encoding = { SGR: 1006, SGR_PIXELS: 1016 }[coreMouseService.activeEncoding];
  let data = encoding ? `\x1B[?${encoding}h` : "";
  if (cursorStyle) data += `\x1B[${{ block: 1, underline: 3, bar: 5 }[cursorStyle] + (cursorBlink ? 0 : 1)} q`;
  data += coreService.isCursorHidden ? "\x1B[?25l" : "\x1B[?25h";
  const { originMode } = screen.modes;
  const { scrollTop: top, scrollBottom: bottom } = buffer;
  const region = top > 0 || bottom < screen.rows - 1;
  if (region) data += `\x1B[${top + 1};${bottom + 1}r`;
  if (region || originMode) {
    const { cursorX, cursorY } = screen.buffer.active;
    data += `\x1B[${cursorY + 1 - (originMode ? top : 0)};${cursorX + 1}H`;
  }
  return data;
}
function cwdFromUrl(url, platform = process.platform) {
  try {
    const u = new URL(url);
    if (u.protocol !== "file:") return void 0;
    const path = decodeURIComponent(u.pathname);
    if (platform !== "win32") return path;
    return path.replace(/^\/([a-z]):?(?=\/|$)/i, (_2, drive) => `${drive.toUpperCase()}:`);
  } catch {
    return void 0;
  }
}
function rgbReply(hex) {
  const m2 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  return m2 ? `rgb:${m2[1]}${m2[1]}/${m2[2]}${m2[2]}/${m2[3]}${m2[3]}` : void 0;
}
const thisMachine = {
  platform: process.platform,
  env: process.env,
  exists: existsSync,
  wsl: () => new Promise((resolve) => {
    execFile(
      "wsl.exe",
      ["--list", "--quiet"],
      { encoding: "buffer", timeout: 4e3, windowsHide: true },
      (err, stdout) => resolve(err ? [] : parseWslList(stdout))
    );
  }),
  etcShells: () => {
    try {
      return readFileSync("/etc/shells", "utf8");
    } catch {
      return "";
    }
  }
};
function parseWslList(out) {
  const text2 = out.includes(0) ? out.toString("utf16le") : out.toString("utf8");
  return text2.replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^docker-desktop/i.test(l));
}
function splitCommand(line) {
  return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m2) => m2[1] ?? m2[2] ?? "").filter(Boolean);
}
function onPath(m2, name) {
  const path = Object.entries(m2.env).find(([k3]) => k3.toLowerCase() === "path")?.[1] ?? "";
  const sep = m2.platform === "win32" ? ";" : m2.platform === process.platform ? delimiter : ":";
  return path.split(sep).filter(Boolean).map((dir) => join(dir, name)).find((p2) => m2.exists(p2));
}
const first = (m2, ...paths) => paths.find((p2) => !!p2 && m2.exists(p2));
async function windowsShells(m2) {
  const { env } = m2;
  const files = env.ProgramFiles ?? "C:\\Program Files";
  const system = join(env.SystemRoot ?? "C:\\Windows", "System32");
  const local = env.LOCALAPPDATA ?? "";
  const out = [];
  const pwsh = first(m2, join(files, "PowerShell", "7", "pwsh.exe"), onPath(m2, "pwsh.exe"), join(local, "Microsoft", "WindowsApps", "pwsh.exe"));
  if (pwsh) out.push({ id: "pwsh", label: "PowerShell", kind: "powershell", file: pwsh, args: ["-NoLogo"] });
  const old = first(m2, join(system, "WindowsPowerShell", "v1.0", "powershell.exe"));
  if (old) out.push({ id: "powershell", label: "Windows PowerShell", kind: "powershell", file: old, args: ["-NoLogo"] });
  const git = first(
    m2,
    join(files, "Git", "bin", "bash.exe"),
    join(local, "Programs", "Git", "bin", "bash.exe"),
    env.USERPROFILE && join(env.USERPROFILE, "scoop", "apps", "git", "current", "bin", "bash.exe")
  );
  if (git) out.push({ id: "git-bash", label: "Git Bash", kind: "bash", file: git, args: ["--login", "-i"] });
  const cmd = first(m2, env.ComSpec, join(system, "cmd.exe"));
  if (cmd) out.push({ id: "cmd", label: "Command Prompt", kind: "cmd", file: cmd, args: [] });
  const wsl = first(m2, join(system, "wsl.exe"));
  if (wsl) {
    for (const name of await m2.wsl()) out.push({ id: `wsl:${name}`, label: name, kind: "linux", file: wsl, args: ["-d", name] });
  }
  return out;
}
const KINDS = { bash: "bash", zsh: "zsh", fish: "fish", pwsh: "powershell" };
function posixShells(m2) {
  const listed = m2.etcShells().split("\n").map((l) => l.trim()).filter((l) => l.startsWith("/") && basename(l) !== "sh");
  const paths = [m2.env.SHELL, ...listed, "/bin/zsh", "/bin/bash", "/bin/sh"];
  const byName = /* @__PURE__ */ new Map();
  for (const file of paths) {
    if (!file) continue;
    const id = basename(file);
    if (/^(rbash|dash|tmux|screen|nologin|false|git-shell)$/.test(id) || byName.has(id) || !m2.exists(file)) continue;
    if (id === "sh" && byName.size) continue;
    byName.set(id, {
      id,
      label: id,
      kind: KINDS[id] ?? "other",
      file,
      // A Mac app is not started from a login shell, so without -l a terminal has no
      // Homebrew on its PATH. Terminal.app does the same; on Linux nothing does.
      args: m2.platform === "darwin" && KINDS[id] && id !== "pwsh" ? ["-l"] : []
    });
  }
  return [...byName.values()];
}
async function findShells(m2, custom) {
  const found = m2.platform === "win32" ? await windowsShells(m2) : posixShells(m2);
  const [file, ...args] = splitCommand(custom);
  if (file) {
    const label = basename(file.replaceAll("\\", "/")).replace(/\.exe$/i, "");
    found.push({ id: "custom", label, kind: KINDS[label.toLowerCase()] ?? "other", file, args });
  }
  return found;
}
function pickShell(shells, ...ids) {
  for (const id of ids) {
    const hit = id && shells.find((s) => s.id === id);
    if (hit) return hit;
  }
  return shells[0];
}
const MAX_SESSIONS = 40;
const SHELLS_FOR_MS = 6e4;
const MAX_INPUT = 1024 * 1024;
const PAGE_PREFS = [
  "defaultShell",
  "scheme",
  "fontSize",
  "cursorStyle",
  "cursorBlink",
  "copyOnSelect",
  "rightClick",
  "confirmPaste"
];
class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const isDir = (path) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};
const text = (v2, max = 4096) => typeof v2 === "string" && v2.length <= max ? v2 : void 0;
function whole(v2, max, what) {
  if (typeof v2 !== "number" || !Number.isInteger(v2) || v2 < 1) throw new Refused(400, `${what} must be a whole number above zero`);
  return Math.min(v2, max);
}
function attachments(v2) {
  if (!Array.isArray(v2)) return [];
  return v2.slice(0, 200).flatMap((a) => {
    const s = text(a?.s, 100);
    const { n: n10, cols, rows } = a?.from ?? {};
    const from = typeof n10 === "number" && typeof cols === "number" && typeof rows === "number" ? { n: n10, cols, rows } : void 0;
    return s ? [{ s, ...from ? { from } : {} }] : [];
  });
}
function colorsOf(v2) {
  const c = v2;
  const fg = text(c?.fg, 32);
  const bg = text(c?.bg, 32);
  const cursor = text(c?.cursor, 32);
  return fg && bg && cursor ? { fg, bg, cursor } : void 0;
}
let running;
const GLOBAL_PROJECT = "__global__";
function activateWith(ctx, load) {
  const prefs = () => ({ ...DEFAULT_PREFS, ...ctx.settings.get() });
  let found;
  const shells = () => {
    const custom = prefs().customShell;
    if (!found || found.custom !== custom || Date.now() - found.at > SHELLS_FOR_MS) {
      found = { at: Date.now(), custom, shells: findShells(thisMachine, custom) };
    }
    return found.shells;
  };
  const windowsBuild = process.platform === "win32" ? Number(release$1().split(".")[2]) || 0 : void 0;
  const host = async () => {
    const all = await shells();
    return {
      shells: all.map(({ id, label, kind }) => ({ id, label, kind })),
      defaultShell: pickShell(all, prefs().defaultShell)?.id ?? "",
      ...windowsBuild === void 0 ? {} : { windowsBuild }
    };
  };
  const hub = new Hub({ prefs, host, changed: () => ctx.emit({ sessions: true }) });
  running = hub;
  ctx.settings.onChange(() => void hub.prefsChanged());
  let pty;
  const session = (req) => {
    const s = hub.find(req.params.id);
    if (!s) throw new Refused(404, "that terminal is closed");
    return s;
  };
  const json = (fn) => (req, reply) => answer(reply, () => {
    if (typeof req.body !== "object" || req.body === null) throw new Refused(400, "a JSON body is required");
    return fn(req.body, req, reply);
  });
  const answer = async (reply, fn) => {
    try {
      return await fn();
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      return reply.code(err.status).send({ error: err.message });
    }
  };
  ctx.routes((r5) => {
    r5.get("/sessions", () => Promise.resolve({ sessions: hub.list() }));
    r5.post(
      "/sessions",
      json(async (body) => {
        const project = text(body.project, 200);
        if (!project) throw new Refused(400, "project is required");
        const cols = whole(body.cols, MAX_COLS, "cols");
        const rows = whole(body.rows, MAX_ROWS, "rows");
        const p2 = prefs();
        const shell = pickShell(await shells(), text(body.shell, 200), p2.defaultShell);
        if (!shell) throw new Refused(500, "no shell was found on this machine");
        const repo = project === GLOBAL_PROJECT ? void 0 : (await ctx.projects.get(project))?.repoPath;
        const wanted = [text(body.cwd), repo, homedir()];
        try {
          pty ??= load();
        } catch (err) {
          ctx.log.error("node-pty did not load", err);
          throw new Refused(500, `Terminals cannot run here: ${err instanceof Error ? err.message : String(err)}`);
        }
        if (hub.size >= MAX_SESSIONS) throw new Refused(409, `${MAX_SESSIONS} terminals are open. Close one first.`);
        const s = new Session({
          id: randomUUID(),
          projectId: project,
          shell,
          cwd: wanted.find((d) => !!d && existsSync(d) && isDir(d)) ?? homedir(),
          cols,
          rows,
          scrollback: p2.scrollback,
          windowsBuild,
          env: terminalEnv(process.env, ctx.version),
          pty,
          colors: () => hub.colors,
          events: hub
        });
        hub.add(s);
        return s.info;
      })
    );
    r5.post(
      "/sessions/:id/input",
      json((body, req) => {
        const data = text(body.d, MAX_INPUT);
        const page = text(body.page, 100);
        if (data === void 0 || !page || typeof body.seq !== "number") throw new Refused(400, "d, page and seq are required");
        session(req).input(data, page, body.seq);
        return { ok: true };
      })
    );
    r5.post(
      "/sessions/:id/resize",
      json((body, req) => {
        session(req).resize(whole(body.cols, MAX_COLS, "cols"), whole(body.rows, MAX_ROWS, "rows"));
        return { ok: true };
      })
    );
    r5.post(
      "/sessions/:id/rename",
      json((body, req) => {
        session(req).rename((text(body.name, 200) ?? "").trim());
        return { ok: true };
      })
    );
    r5.post(
      "/sessions/:id/clear",
      json((_body, req) => {
        hub.clear(session(req));
        return { ok: true };
      })
    );
    r5.post(
      "/sessions/:id/restart",
      json((_body, req) => {
        session(req).restart();
        return { ok: true };
      })
    );
    r5.post(
      "/sessions/:id/close",
      json((_body, req) => {
        hub.find(req.params.id)?.close();
        return { ok: true };
      })
    );
    r5.post(
      "/prefs",
      json(async (body) => {
        const other = Object.keys(body).find((k3) => !PAGE_PREFS.includes(k3));
        if (other) throw new Refused(403, `${other} is changed under Settings → Plugins → Terminal`);
        await ctx.settings.set(body).catch((err) => {
          throw new Refused(400, err instanceof Error ? err.message : String(err));
        });
        return { ok: true };
      })
    );
    r5.post(
      "/colors",
      json((body) => {
        hub.colors = colorsOf(body) ?? hub.colors;
        return { ok: true };
      })
    );
    r5.post(
      "/stream",
      json(async (body, _req, reply) => {
        hub.colors = colorsOf(body.colors) ?? hub.colors;
        const attach = attachments(body.attach);
        const { raw } = reply;
        reply.hijack();
        raw.writeHead(200, {
          "content-type": "application/x-ndjson; charset=utf-8",
          // no-transform, or a proxy that compresses holds the output back to do it.
          "cache-control": "no-cache, no-transform",
          "x-accel-buffering": "no"
        });
        raw.flushHeaders();
        raw.socket?.setNoDelay(true);
        let gone = false;
        let stop;
        const over = () => {
          gone = true;
          stop?.();
        };
        raw.on("close", over);
        raw.on("error", over);
        const sink = {
          write: (chunk) => void raw.write(chunk),
          get writableLength() {
            return raw.writableLength;
          },
          onDrain: (fn) => void raw.on("drain", fn),
          end: () => void raw.end()
        };
        stop = await hub.open(sink, attach);
        if (gone) stop();
      })
    );
    r5.post(
      "/views/:view/attach",
      json((body, req) => {
        const view = hub.view(req.params.view);
        const [a] = attachments([body]);
        if (!view) throw new Refused(404, "no such view");
        if (a && hub.find(a.s)) view.attach(a);
        return { ok: true };
      })
    );
    r5.post(
      "/views/:view/detach",
      json((body, req) => {
        hub.view(req.params.view)?.detach(text(body.s, 100) ?? "");
        return { ok: true };
      })
    );
  });
}
const server = definePlugin({
  activate(ctx) {
    activateWith(ctx, () => loadPty(ctx.dir));
  },
  deactivate() {
    running?.dispose();
    running = void 0;
  }
});
export {
  activateWith,
  server as default
};
