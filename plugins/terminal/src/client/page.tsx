/** The Terminal page: tabs, splits, and the shells to start. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import {
  ChevronDown, Columns2, EllipsisVertical, Pencil, Plus, Rows2, Search, Settings2, SquareArrowOutUpRight, X,
} from "lucide-react";
import type { ClientHostKit, PluginProjectRef } from "@dispatch/plugin-sdk";
import type { SessionInfo } from "../protocol.js";
import { keyLabel, type Command } from "./keys.js";
import { useEnv, type MenuPart } from "./kit.js";
import * as L from "./layout.js";
import { Menu, type MenuState } from "./menu.js";
import { Pane, PoppedOut } from "./pane.js";
import { MAX_WINDOWS } from "./popouts.js";
import { schemeFor } from "./schemes.js";
import { SettingsDialog } from "./settings.js";
import { ShellIcon } from "./shell-icon.js";
import { createStore, useStore, type Store } from "./store.js";
import { titleOf } from "./titles.js";

/** Layouts by project, kept in this browser. */
export function createLayouts(prefix: string) {
  const stores = new Map<string, Store<{ layout: L.Layout }>>();
  return (project: string) => {
    let store = stores.get(project);
    if (!store) {
      const key = `${prefix}:${project}`;
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(key);
      } catch {
        /* switched off */
      }
      store = createStore({ layout: L.parse(saved) });
      const s = store;
      s.subscribe(() => {
        try {
          localStorage.setItem(key, JSON.stringify(s.get().layout));
        } catch {
          /* full: it lasts as long as the page */
        }
      });
      stores.set(project, store);
    }
    return store;
  };
}

/** Leaving the page and coming back within this keeps the stream, and with it every screen, current. */
const LINGER_MS = 20_000;
let closing: ReturnType<typeof setTimeout> | undefined;

export interface PageProps {
  project: PluginProjectRef;
  store: Store<{ layout: L.Layout }>;
  ui: ClientHostKit;
}

export function TerminalPage({ project, store, ui }: PageProps) {
  const env = useEnv();
  const { link, popouts } = env;
  const { status, problem, ready, sessions, ending, prefs, host } = useStore(link.state, (s) => s);
  const out = useStore(popouts!.out, (s) => s.sessions);
  const saved = useStore(store, (s) => s.layout);
  /** Being made, and to be put in a split: not to be given a tab of their own in the meantime. */
  const [making, setMaking] = useState(0);
  const [grab, setGrab] = useState(0);
  const [menu, setMenu] = useState<MenuState>();
  const [settings, setSettings] = useState(false);
  const [renaming, setRenaming] = useState<string>();
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    clearTimeout(closing);
    link.open();
    return () => void (closing = setTimeout(() => link.close(), LINGER_MS));
  }, [link]);

  const mine = useMemo(
    // One that is being closed has left the layout, and would be given a new tab until it is gone.
    () => Object.values(sessions).filter((s) => s.projectId === project.id && !ending[s.id]).sort((a, b) => a.createdAt - b.createdAt),
    [sessions, ending, project.id],
  );
  const layout = useMemo(() => {
    if (!ready) return L.EMPTY;
    const placed = new Set(saved.tabs.flatMap((t) => L.leaves(t.root)));
    return L.reconcile(saved, mine.filter((s) => !making || placed.has(s.id)).map((s) => s.id));
  }, [ready, saved, mine, making]);

  /** Every change starts from what is on screen, not from what was stored before the sessions were known. */
  const now = useRef(layout);
  now.current = layout;
  /** A change made with the keyboard outside the terminals leaves it there: the next arrow would go to a shell. */
  const staying = useRef(false);
  const change = (fn: (l: L.Layout) => L.Layout, stay = false) => {
    now.current = fn(now.current);
    store.set({ layout: now.current });
    staying.current = stay;
    if (!stay) setGrab((n) => n + 1);
  };
  // After the panes' effects, which run first.
  useEffect(() => void (staying.current = false));

  const tab = L.activeTab(layout);
  const active = tab?.active;

  const start = async (shell?: string, beside?: { s: string; dir: L.Dir }) => {
    // What is on screen may never have been stored, and only what is stored stays while one is made.
    if (ready) change((l) => l, true);
    setMaking((n) => n + 1);
    try {
      const near = beside && sessions[beside.s];
      const made = await link.create({
        project: project.id,
        // Beside a terminal means like it: the same shell, in the same place.
        shell: shell ?? near?.shell,
        cwd: near?.cwd,
        ...guessSize(stage.current, prefs.fontSize, beside?.dir),
      });
      change((l) => (beside ? L.split(l, beside.s, made.id, beside.dir) : L.add(l, made.id)));
    } catch (err) {
      env.toast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setMaking((n) => n - 1);
    }
  };

  const split = (dir: L.Dir) => active && void start(undefined, { s: active, dir });
  const close = (s: string) => {
    change((l) => L.remove(l, s));
    void link.end(s);
  };
  const popOut = (s: string) => {
    const problem = popouts!.open(s);
    if (problem === "blocked") env.toast("The browser blocked the window. Allow pop-ups for Dispatch and try again.", "error");
    if (problem === "full") env.toast(`${MAX_WINDOWS} terminals can be in windows of their own at once. Bring one back first.`);
  };

  const command = (c: Command) => {
    if (typeof c === "object") return change((l) => (l.tabs[c.tab] ? { ...l, active: l.tabs[c.tab]!.id } : l));
    const size = (n: number) => link.setPrefs({ fontSize: Math.min(32, Math.max(8, n)) });
    const run: Partial<Record<typeof c, () => void>> = {
      new: () => void start(),
      "split-row": () => split("row"),
      "split-col": () => split("col"),
      close: () => active && close(active),
      "next-tab": () => change((l) => L.stepTab(l, 1)),
      "prev-tab": () => change((l) => L.stepTab(l, -1)),
      "next-pane": () => change((l) => L.stepPane(l, 1)),
      "font-up": () => size(prefs.fontSize + 1),
      "font-down": () => size(prefs.fontSize - 1),
      "font-reset": () => size(13),
    };
    run[c]?.();
  };

  const paneParts = (s: string): MenuPart[] => [
    "line",
    { label: "Split right", icon: <Columns2 />, hint: keyLabel("Alt+Shift+D", "⌥⇧D"), run: () => void start(undefined, { s, dir: "row" }) },
    { label: "Split down", icon: <Rows2 />, hint: keyLabel("Alt+Shift+S", "⌥⇧S"), run: () => void start(undefined, { s, dir: "col" }) },
    // Of the tab it is on, which a menu on the tab strip has only just shown.
    ...(L.leaves(L.tabOf(layout, s)?.root ?? { s }).length > 1
      ? [{ label: "Move to its own tab", icon: <Plus />, run: () => change((l) => L.add(L.remove(l, s), s)) }]
      : []),
    { label: "Open in a window", icon: <SquareArrowOutUpRight />, run: () => popOut(s) },
    { label: "Rename", icon: <Pencil />, run: () => setRenaming(L.tabOf(layout, s)?.id) },
    "line",
    { label: "Close", icon: <X />, hint: keyLabel("Alt+Shift+W", "⌥⇧W"), run: () => close(s) },
  ];

  const newMenu = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setMenu({
      at: { x: r.left, y: r.bottom + 4 },
      parts: [
        { heading: "New terminal" },
        ...host.shells.map((s) => ({
          label: s.label,
          icon: <ShellIcon kind={s.kind} />,
          hint: s.id === host.defaultShell ? "default" : undefined,
          run: () => void start(s.id),
        })),
        "line",
        { label: "Settings…", icon: <Settings2 />, run: () => setSettings(true) },
      ],
    });
  };

  const draw = (node: L.Node, tabId: string, path = ""): JSX.Element => {
    if ("s" in node) {
      const { s } = node;
      const background = schemeFor(prefs.scheme).background;
      if (out[s]) return <PoppedOut key={s} session={s} background={background} />;
      return (
        <Pane
          key={s}
          session={s}
          focused={s === active}
          grab={grab}
          staying={staying}
          onFocus={() => {
            if (now.current.tabs.find((t) => t.id === tabId)?.active !== s) change((l) => L.focus(l, s));
          }}
          onCommand={command}
          extra={paneParts(s)}
        />
      );
    }
    return (
      <Split key={path} dir={node.dir} ratio={node.ratio} onRatio={(r) => change((l) => L.setRatio(l, tabId, path, r), true)}>
        {draw(node.a, tabId, `${path}a`)}
        {draw(node.b, tabId, `${path}b`)}
      </Split>
    );
  };

  const { IconButton } = ui;
  return (
    <div className="dt dt-page">
      {tab && (
        <div className="dt-bar">
          <Tabs
            layout={layout}
            sessions={sessions}
            out={out}
            link={link}
            renaming={renaming}
            onRename={setRenaming}
            onShow={(id, stay) => change((l) => ({ ...l, active: id }), stay)}
            onMove={(id, to) => change((l) => L.moveTab(l, id, to))}
            onClose={(t) => L.leaves(t.root).forEach(close)}
            onMenu={(at, t) => setMenu({ at, parts: paneParts(t.active).slice(1) })}
          />
          <IconButton tip={`New terminal (${keyLabel("Alt+Shift+N", "⌥⇧N")})`} onClick={() => void start()}>
            <Plus />
          </IconButton>
          <IconButton tip="Choose a shell" aria-label="Choose a shell" onClick={(e) => newMenu(e.currentTarget)}>
            <ChevronDown />
          </IconButton>
          <span className="dt-grow" />
          <span className="dt-wide">
            <IconButton tip={`Split right (${keyLabel("Alt+Shift+D", "⌥⇧D")})`} onClick={() => split("row")}>
              <Columns2 />
            </IconButton>
            <IconButton tip={`Split down (${keyLabel("Alt+Shift+S", "⌥⇧S")})`} onClick={() => split("col")}>
              <Rows2 />
            </IconButton>
            <IconButton
              tip={`Find (${keyLabel("Ctrl+Shift+F", "⌘F")})`}
              disabled={!active || out[active]}
              onClick={() => active && env.view(active).hooks?.command("find")}
            >
              <Search />
            </IconButton>
            <IconButton tip="Open in a window" disabled={!active} onClick={() => active && popOut(active)}>
              <SquareArrowOutUpRight />
            </IconButton>
          </span>
          <IconButton
            tip="More"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMenu({
                at: { x: r.right, y: r.bottom + 4 },
                end: true,
                parts: [
                  ...(active ? paneParts(active).slice(1) : []),
                  "line",
                  { label: "Settings…", icon: <Settings2 />, run: () => setSettings(true) },
                ],
              });
            }}
          >
            <EllipsisVertical />
          </IconButton>
        </div>
      )}
      <div ref={stage} className="dt-stage">
        {tab ? (
          draw(tab.root, tab.id)
        ) : (
          <Launcher project={project} busy={!ready || making > 0} waiting={!ready} problem={problem} onStart={(s) => void start(s)} />
        )}
        {status === "lost" && ready && (
          <div className="dt-lost" role="status">
            <i /> {problem ?? "Reconnecting…"}
          </div>
        )}
      </div>
      {menu && <Menu {...menu} onClose={() => setMenu(undefined)} />}
      {settings && <SettingsDialog ui={ui} link={link} onClose={() => setSettings(false)} />}
    </div>
  );
}

/** Close enough that the shell's first screen seldom has to be laid out again. */
function guessSize(stage: HTMLElement | null, font: number, dir?: L.Dir): { cols: number; rows: number } {
  const w = ((stage?.clientWidth ?? 800) - 40) / (dir === "row" ? 2 : 1);
  const h = ((stage?.clientHeight ?? 500) - 32) / (dir === "col" ? 2 : 1);
  return { cols: Math.max(20, Math.floor(w / (font * 0.6))), rows: Math.max(5, Math.floor(h / (font * 1.58))) };
}

/* ------------------------------------------------------------------ tabs */

interface TabsProps {
  layout: L.Layout;
  sessions: Record<string, SessionInfo>;
  out: Record<string, true>;
  link: ReturnType<typeof useEnv>["link"];
  renaming?: string;
  onRename(id: string | undefined): void;
  /** `stay` leaves the keyboard on the tabs. */
  onShow(id: string, stay?: boolean): void;
  onMove(id: string, to: number): void;
  onClose(tab: L.Tab): void;
  onMenu(at: { x: number; y: number }, tab: L.Tab): void;
}

function Tabs({ layout, sessions, out, link, renaming, onRename, onShow, onMove, onClose, onMenu }: TabsProps) {
  const { IconButton } = useEnv().ui;
  const unread = useStore(link.state, (s) => s.unread);
  const [dragged, setDragged] = useState<string>();
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strip.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [layout.active, layout.tabs.length]);

  return (
    <div
      ref={strip}
      className="dt-tabs"
      role="tablist"
      aria-label="Terminals"
      // A mouse wheel goes up and down; the strip goes sideways.
      onWheel={(e) => void (e.currentTarget.scrollLeft += e.deltaY)}
    >
      {layout.tabs.map((t, i) => {
        const s = sessions[t.active];
        if (!s) return null;
        const all = L.leaves(t.root);
        const selected = t.id === layout.active;
        const news = selected ? undefined : all.some((x) => unread[x] === "bell") ? "bell" : all.some((x) => unread[x]) ? "output" : undefined;
        const title = titleOf(s);
        return (
          <div
            key={t.id}
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="dt-tab"
            data-tab={t.id}
            data-dragged={dragged === t.id}
            data-ended={s.status === "exited"}
            title={`${title}\n${s.shellLabel} in ${s.cwd}`}
            draggable={renaming !== t.id}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", title);
              setDragged(t.id);
            }}
            onDragOver={(e) => {
              if (!dragged) return;
              e.preventDefault();
              if (dragged !== t.id) onMove(dragged, i);
            }}
            onDragEnd={() => setDragged(undefined)}
            onClick={() => onShow(t.id)}
            onDoubleClick={() => onRename(t.id)}
            onAuxClick={(e) => e.button === 1 && onClose(t)}
            onContextMenu={(e) => {
              e.preventDefault();
              onShow(t.id);
              onMenu({ x: e.clientX, y: e.clientY }, t);
            }}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
              if (e.key === "Enter" || e.key === " ") onShow(t.id);
              else if (e.key === "F2") onRename(t.id);
              else if (e.key === "Delete") onClose(t);
              else if (layout.tabs[to]) {
                const { id } = layout.tabs[to];
                onShow(id, true);
                [...strip.current!.querySelectorAll<HTMLElement>("[data-tab]")].find((el) => el.dataset.tab === id)?.focus();
              } else return;
              e.preventDefault();
            }}
          >
            <ShellIcon kind={s.shellKind} />
            {renaming === t.id ? (
              <input
                autoFocus
                aria-label="Name"
                defaultValue={s.name ?? ""}
                placeholder={titleOf({ ...s, name: undefined })}
                onFocus={(e) => e.target.select()}
                // The mouse in here is for the text. The tab would show its terminal, open its menu, or close.
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onAuxClick={(e) => e.stopPropagation()}
                onContextMenu={(e) => e.stopPropagation()}
                onBlur={(e) => {
                  onRename(undefined);
                  if (e.target.value.trim() !== (s.name ?? "")) link.rename(s.id, e.target.value.trim());
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") e.currentTarget.value = s.name ?? "";
                  if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                }}
              />
            ) : (
              <span className="dt-title">{title}</span>
            )}
            {all.length > 1 && <span className="dt-many">{all.length}</span>}
            {all.some((x) => out[x]) && <SquareArrowOutUpRight className="dt-icon" aria-label="in its own window" />}
            {news && <span className="dt-dot" data-bell={news === "bell"} aria-label={news === "bell" ? "wants attention" : "new output"} />}
            <span className="dt-x" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
              <IconButton aria-label={`Close ${title}`} onClick={() => onClose(t)}>
                <X />
              </IconButton>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- splits */

function Split({ dir, ratio, onRatio, children }: { dir: L.Dir; ratio: number; onRatio(r: number): void; children: [JSX.Element, JSX.Element] }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") {
      e.preventDefault();
      return e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = box.current!.getBoundingClientRect();
    onRatio(dir === "row" ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height);
  };
  return (
    <div ref={box} className="dt-split" data-dir={dir} style={{ "--a": `${ratio}fr`, "--b": `${1 - ratio}fr` } as CSSProperties}>
      {children[0]}
      <div
        className="dt-handle"
        role="separator"
        tabIndex={0}
        aria-label="Resize"
        aria-orientation={dir === "row" ? "vertical" : "horizontal"}
        aria-valuenow={Math.round(ratio * 100)}
        onPointerDown={drag}
        onPointerMove={drag}
        onDoubleClick={() => onRatio(0.5)}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -0.03, ArrowUp: -0.03, ArrowRight: 0.03, ArrowDown: 0.03 }[e.key];
          if (!by) return;
          e.preventDefault();
          onRatio(ratio + by);
        }}
      />
      {children[1]}
    </div>
  );
}

/* -------------------------------------------------------------- launcher */

function Launcher({ project, busy, waiting, problem, onStart }: {
  project: PluginProjectRef;
  busy: boolean;
  waiting: boolean;
  problem?: string;
  onStart(shell?: string): void;
}) {
  const env = useEnv();
  const { Button } = env.ui;
  const host = useStore(env.link.state, (s) => s.host);
  // The default first: Enter starts it, because it has the focus.
  const shells = [...host.shells].sort((a, b) => Number(b.id === host.defaultShell) - Number(a.id === host.defaultShell));
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector("button")?.focus({ preventScroll: true });
    // Once there are any. The list itself is a new one with every reconnect.
  }, [host.shells.length > 0]);
  return (
    <div className="dt-launch">
      <div className="dt-mark" aria-hidden>
        <b>❯</b>
        <i />
      </div>
      <h2>{waiting ? (problem ?? "Connecting…") : "Start a terminal"}</h2>
      <p>{project.repoPath ?? "in your home folder"}</p>
      <div ref={list} className="dt-shells">
        {shells.map((s) => (
          <Button key={s.id} disabled={busy} className="dt-card" onClick={() => onStart(s.id)}>
            <ShellIcon kind={s.kind} big />
            <span>{s.label}</span>
            {s.id === host.defaultShell && <kbd>Enter</kbd>}
          </Button>
        ))}
      </div>
    </div>
  );
}
