/** What a page of terminals is made of, the app's or the pop-out's: the link, the kit, and the views it keeps. */
import type { Env, Kit } from "./kit.js";
import { errorOf, Link, type Api } from "./link.js";
import type { Popouts } from "./popouts.js";
import { colorsOf, schemeFor } from "./schemes.js";
import { TermView } from "./term-view.js";

export { errorOf };

export interface Built extends Env {
  /** The app's theme changed: draw everything in the new one. */
  restyle(): void;
}

export function buildEnv(opts: { api: Api; ui: Kit; popouts?: Popouts; toast: Env["toast"] }): Built {
  const link = new Link(opts.api, (m) => opts.toast(m, "error"));
  const views = new Map<string, TermView>();
  let { prefs } = link.state.get();
  const recolor = () => link.setColors(colorsOf(schemeFor(prefs.scheme)));
  recolor();

  link.state.subscribe(() => {
    const now = link.state.get();
    if (now.prefs !== prefs) {
      prefs = now.prefs;
      for (const v of views.values()) v.apply(prefs);
      recolor();
    }
    if (!now.ready) return;
    for (const [id, view] of views) {
      if (now.sessions[id]) continue;
      views.delete(id);
      // After React has taken its pane away, which it does on this same change.
      setTimeout(() => view.dispose(), 100);
    }
  });

  // A tab in the background is throttled, and may have been asleep.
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
      let v = views.get(id);
      if (!v) views.set(id, (v = new TermView(id, link)));
      return v;
    },
    // A new object is a change to everything that reads the preferences, colours included.
    restyle: () => link.state.set((s) => ({ prefs: { ...s.prefs } })),
  };
}

/* The pop-out has no app around it to take colours from, so the app leaves them here. */
const PALETTE_KEY = "dispatch-terminal:palette";

export function leavePalette(vars: Record<string, string>): void {
  try {
    localStorage.setItem(PALETTE_KEY, JSON.stringify(vars));
  } catch {
    /* full, or switched off: the pop-out has a dark palette of its own */
  }
}

export function takePalette(onChange: () => void): void {
  const apply = () => {
    try {
      const vars = JSON.parse(localStorage.getItem(PALETTE_KEY) ?? "{}") as Record<string, string>;
      for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(`--p-${k}`, v);
    } catch {
      /* the stylesheet's own */
    }
  };
  apply();
  window.addEventListener("storage", (e) => {
    if (e.key !== PALETTE_KEY) return;
    apply();
    onChange();
  });
}
