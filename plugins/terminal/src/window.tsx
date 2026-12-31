/**
 * The pop-out: one terminal, alone in a window.
 *
 * A page of its own and not a part of the app: it works on when the app's tab
 * is reloaded or closed. That is why it signs in for itself, brings its own
 * React, and draws the few of the kit's components that it needs.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { PanelTopClose, Search } from "lucide-react";
import css from "./client/window.css?inline";
import { buildEnv, takePalette } from "./client/env.js";
import { keyLabel, type Command } from "./client/keys.js";
import { EnvContext, type Kit } from "./client/kit.js";
import type { Api } from "./client/link.js";
import { Pane } from "./client/pane.js";
import { announce } from "./client/popouts.js";
import { restoreShell } from "./client/shell-cache.js";
import { ShellIcon } from "./client/shell-icon.js";
import { createStore, useStore } from "./client/store.js";
import { addStyles } from "./client/styles.js";
import { titleOf } from "./client/titles.js";

/* --------------------------------------------------------------- sign-in */

let token: string | undefined;

/**
 * A new access token from the sign-in cookie, as the app gets its own. 409
 * means the app is doing the same this instant, and its new cookie is on the
 * way. With sign-in off this is never reached: nothing answers 401.
 */
async function refresh(): Promise<boolean> {
  for (const wait of [0, 60, 300, 900, 1500]) {
    await new Promise((r) => setTimeout(r, wait));
    const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin", headers: { "x-dispatch-session": "refresh" } });
    if (res.status === 409) continue;
    if (res.ok) token = ((await res.json()) as { accessToken?: string }).accessToken;
    return res.ok;
  }
  return false;
}
let refreshing: Promise<boolean> | undefined;

const api: Api = {
  async fetch(path, init) {
    const ask = () => {
      const headers = new Headers(init?.headers);
      if (token) headers.set("authorization", `Bearer ${token}`);
      return fetch(`/api/plugins/terminal/${path}`, { ...init, headers, credentials: "same-origin" });
    };
    const res = await ask();
    if (res.status !== 401) return res;
    refreshing ??= refresh().finally(() => (refreshing = undefined));
    return (await refreshing) ? ask() : res;
  },
};

/* ------------------------------------------------------------------- kit */

const ui: Kit = {
  Button: ({ variant = "default", size: _size, leftIcon, rightIcon, circle: _circle, children, type = "button", ...rest }) => (
    <button type={type} data-v={variant} {...rest} className={`dw-btn ${rest.className ?? ""}`}>
      {leftIcon}
      {children}
      {rightIcon}
    </button>
  ),
  IconButton: ({ tip, active, size: _size, children, ...rest }) => (
    <button type="button" title={tip} aria-label={tip} aria-pressed={active} data-icon {...rest} className={`dw-btn ${rest.className ?? ""}`}>
      {children}
    </button>
  ),
  MenuItem: ({ icon, children, hint, onClick, disabled, title }) => (
    <button type="button" className="dw-item" onClick={onClick} disabled={disabled} title={title}>
      {icon}
      <span>{children}</span>
      {hint && <small>{hint}</small>}
    </button>
  ),
  Dialog: ({ open, onClose, title, icon, description, children, footer }) =>
    open ? (
      <div className="dw-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
        {/* Focusable, so that a click on its text does not take Escape away from it. */}
        <div className="dw-dialog" role="dialog" aria-modal="true" tabIndex={-1}>
          <h2>
            {icon}
            {title}
          </h2>
          {description && <p>{description}</p>}
          {children}
          <footer>{footer}</footer>
        </div>
      </div>
    ) : null,
};

const toasts = createStore<{ text: string; n: number }>({ text: "", n: 0 });

/* ---------------------------------------------------------------- window */

const session = decodeURIComponent(location.hash.slice(1));
const style = document.createElement("style");
style.textContent = css;
document.head.append(style);
addStyles();
let restyle = () => {};
takePalette(() => restyle());
const env = buildEnv({ api, ui, toast: (text) => toasts.set(({ n }) => ({ text, n: n + 1 })) });
restyle = env.restyle;

function Toast() {
  const { text, n } = useStore(toasts, (t) => t);
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(() => toasts.set({ text: "" }), 4000);
    return () => clearTimeout(timer);
  }, [text, n]);
  return text ? (
    <div className="dw-toast" role="status">
      {text}
    </div>
  ) : null;
}

function PopOut() {
  const { ready, problem, sessions, status, prefs } = useStore(env.link.state, (s) => s);
  const info = sessions[session];
  const [seen, setSeen] = useState(false);
  const title = info ? titleOf(info) : "Terminal";

  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    if (info) setSeen(true);
    // It ended while we watched, so there is nothing left to show.
    else if (ready && seen) window.close();
  }, [info, ready, seen]);

  const command = (c: Command) => {
    const size = (n: number) => env.link.setPrefs({ fontSize: Math.min(32, Math.max(8, n)) });
    if (c === "font-up") size(prefs.fontSize + 1);
    if (c === "font-down") size(prefs.fontSize - 1);
    if (c === "font-reset") size(13);
    if (c === "close") window.close();
  };

  return (
    <div className="dt dw">
      <div className="dw-bar">
        {info && <ShellIcon kind={info.shellKind} />}
        <span className="dw-title">{title}</span>
        {info && (
          <>
            <ui.IconButton tip={`Find (${keyLabel("Ctrl+Shift+F", "⌘F")})`} onClick={() => env.view(session).hooks?.command("find")}>
              <Search />
            </ui.IconButton>
            <ui.IconButton tip="Back to Dispatch" onClick={() => window.close()}>
              <PanelTopClose />
            </ui.IconButton>
          </>
        )}
      </div>
      <div className="dw-main">
        {info ? (
          <Pane session={session} focused onCommand={command} />
        ) : (
          <p className="dw-note">{problem ?? (ready ? "This terminal has been closed." : "Connecting…")}</p>
        )}
        {status === "lost" && info && (
          <div className="dt-lost" role="status">
            <i /> {problem ?? "Reconnecting…"}
          </div>
        )}
      </div>
      <Toast />
    </div>
  );
}

announce(session);
restoreShell((html) => html.includes("./window.js")).catch(() => {});
env.link.open();
createRoot(document.getElementById("root")!).render(
  <EnvContext.Provider value={env}>
    <PopOut />
  </EnvContext.Provider>,
);
