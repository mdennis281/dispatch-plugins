/**
 * Terminals in windows of their own, seen from both sides.
 *
 * The app and the window talk over a BroadcastChannel and not only through the
 * handle `window.open` returns: the handle dies with a reload of the app, and
 * the window does not. So the app asks who is out there when it starts.
 */
import { createStore } from "./store.js";

type Message = { t: "who" } | { t: "here" | "gone" | "back" | "front"; s: string };

/** A window that reloads says `gone` and then `here`; its pane should not flash up in between. */
const RELOAD_MS = 700;

const channel = () => new BroadcastChannel("dispatch-terminal");

export class Popouts {
  readonly out = createStore<{ sessions: Record<string, true> }>({ sessions: {} });
  private readonly bus = channel();
  private readonly windows = new Map<string, Window>();
  private readonly leaving = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(private readonly url: string) {
    this.bus.onmessage = (e: MessageEvent<Message>) => {
      const m = e.data;
      if (m.t === "here") this.mark(m.s);
      if (m.t === "gone") {
        clearTimeout(this.leaving.get(m.s));
        this.leaving.set(m.s, setTimeout(() => this.unmark(m.s), RELOAD_MS));
      }
    };
    this.bus.postMessage({ t: "who" } satisfies Message);
    // A window that crashed says nothing.
    setInterval(() => {
      for (const [s, w] of this.windows) if (w.closed) this.unmark(s);
    }, 1000);
  }

  private mark(s: string): void {
    clearTimeout(this.leaving.get(s));
    this.leaving.delete(s);
    if (!this.out.get().sessions[s]) this.out.set((st) => ({ sessions: { ...st.sessions, [s]: true } }));
  }

  private unmark(s: string): void {
    this.leaving.delete(s);
    this.windows.delete(s);
    this.out.set(({ sessions: { [s]: _, ...sessions } }) => ({ sessions }));
  }

  /** False when the browser blocked it. Must be called from a click. */
  open(s: string): boolean {
    // An installed app gives a plain open() a full window of its own; a browser gives it a
    // tab unless a size is asked for.
    const installed = ["window-controls-overlay", "standalone", "minimal-ui"].some((m) => matchMedia(`(display-mode: ${m})`).matches);
    // Named, so that asking twice brings up the one that is there.
    const w = window.open(`${this.url}#${encodeURIComponent(s)}`, `dt-${s}`, installed ? undefined : "popup=yes,width=940,height=600");
    if (!w) return false;
    this.windows.set(s, w);
    this.mark(s);
    return true;
  }

  front(s: string): void {
    const w = this.windows.get(s);
    if (w && !w.closed) w.focus();
    else this.bus.postMessage({ t: "front", s } satisfies Message);
  }

  back(s: string): void {
    this.bus.postMessage({ t: "back", s } satisfies Message);
    this.windows.get(s)?.close();
    this.unmark(s);
  }
}

/** The window's side. */
export function announce(s: string): void {
  const bus = channel();
  const say = (t: "here" | "gone") => bus.postMessage({ t, s } satisfies Message);
  bus.onmessage = (e: MessageEvent<Message>) => {
    if (e.data.t === "who") say("here");
    else if (e.data.t === "back" && e.data.s === s) window.close();
    else if (e.data.t === "front" && e.data.s === s) window.focus();
  };
  window.addEventListener("pagehide", () => say("gone"));
  window.addEventListener("pageshow", () => say("here"));
  say("here");
}
