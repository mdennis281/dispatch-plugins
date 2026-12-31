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

/**
 * A browser opens six connections to a server over HTTP/1.1, for all of its
 * windows together, and each of these keeps one for its stream. Six would
 * leave Dispatch none to type or chat with. The page in the app needs one as
 * well, and what is left is for everything else.
 */
export const MAX_WINDOWS = 3;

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

  /** Why it did not open, if it did not. Must be called from a click. */
  open(s: string): "blocked" | "full" | undefined {
    // Those opened from another tab, or before a reload, are counted too: they have said they are here.
    const { sessions } = this.out.get();
    if (!sessions[s] && Object.keys(sessions).length >= MAX_WINDOWS) return "full";
    // An installed app gives a plain open() a full window of its own; a browser gives it a
    // tab unless a size is asked for.
    const installed = ["window-controls-overlay", "standalone", "minimal-ui"].some((m) => matchMedia(`(display-mode: ${m})`).matches);
    // Named, so that asking twice brings up the one that is there.
    const w = window.open(`${this.url}#${encodeURIComponent(s)}`, `dt-${s}`, installed ? undefined : "popup=yes,width=940,height=600");
    if (!w) return "blocked";
    this.windows.set(s, w);
    this.mark(s);
    return undefined;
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
