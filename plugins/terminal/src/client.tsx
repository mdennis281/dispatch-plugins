/** The client half: the Terminal page under Controls, with the number running beside it. */
import { useEffect } from "react";
import { SquareTerminal } from "lucide-react";
import { defineClientPlugin } from "@dispatch/plugin-sdk";
import type { ClientHost } from "@dispatch/plugin-sdk";
import type { SessionInfo } from "./protocol.js";
import { buildEnv, leavePalette } from "./client/env.js";
import { EnvContext } from "./client/kit.js";
import { createLayouts, TerminalPage } from "./client/page.js";
import { Popouts } from "./client/popouts.js";
import { cssVar, PALETTE } from "./client/schemes.js";
import { createStore, useStore } from "./client/store.js";
import { addStyles } from "./client/styles.js";

/** The sidebar's number. Asked for on its own, because the page's stream is open only while the page is. */
function counter(host: ClientHost) {
  const store = createStore<{ sessions?: SessionInfo[] }>({});
  let asking = false;
  let again = false;
  const load = async (): Promise<void> => {
    if (asking) return void (again = true);
    asking = true;
    try {
      const res = await host.api.fetch("sessions");
      if (res.ok) store.set((await res.json()) as { sessions: SessionInfo[] });
    } catch {
      /* the next change, or the next connection, asks again */
    }
    asking = false;
    if (again) {
      again = false;
      void load();
    }
  };
  host.events.onPlugin(() => void load());
  host.events.on("hello", () => void load());
  return function useCount(project: string): number | undefined {
    const sessions = useStore(store, (s) => s.sessions);
    useEffect(() => {
      if (!store.get().sessions) void load();
    }, []);
    return sessions?.filter((s) => s.projectId === project && s.status === "running").length;
  };
}

export default defineClientPlugin({
  activate(host) {
    // Before Dispatch had pages there is nowhere to put a terminal.
    if (!host.slots.page) {
      host.toast("Terminal needs a newer Dispatch", { kind: "warn", detail: "Update Dispatch to get its page in the sidebar." });
      return;
    }
    addStyles();
    const env = buildEnv({
      api: { fetch: (path, init) => host.api.fetch(path, init) },
      ui: host.ui,
      popouts: new Popouts("/plugins/terminal/window.html"),
      toast: (message, kind) => host.toast(message, { kind }),
    });
    // Two instances on one address, a stable and a dev one, have different sessions.
    const layouts = createLayouts(`dispatch-terminal:layout:${host.instance?.id ?? "local"}`);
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
      render: (project) => (
        <EnvContext.Provider value={env}>
          <TerminalPage project={project} store={layouts(project.id)} ui={host.ui} />
        </EnvContext.Provider>
      ),
    });
  },
});
