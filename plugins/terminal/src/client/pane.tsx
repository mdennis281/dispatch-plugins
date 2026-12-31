/** One terminal on the page, with what lies over it: search, its size, a pasted-lines question, its end. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, CaseSensitive, ClipboardPaste, Copy, CopyCheck, Eraser, Regex, RotateCw, Search, SquareArrowOutUpRight,
  TextSelect, X,
} from "lucide-react";
import { useEnv, type MenuPart } from "./kit.js";
import { keyLabel, type Command } from "./keys.js";
import { Menu, type MenuState } from "./menu.js";
import { schemeFor } from "./schemes.js";
import { useStore } from "./store.js";
import type { TermView } from "./term-view.js";

export interface PaneProps {
  session: string;
  focused: boolean;
  /** Take the keyboard when it appears, and each time this changes. */
  grab?: unknown;
  /** True while a change is drawn that is to leave the keyboard where it is. */
  staying?: { readonly current: boolean };
  onFocus?(): void;
  onCommand(c: Command): void;
  /** What the menu offers besides what every terminal can do. */
  extra?: MenuPart[];
}

/**
 * Takes the keyboard from the terminal when a question is put over it: Enter
 * would run what is on the prompt's line. The kit's dialog leaves the focus
 * where it is, and its Button takes no ref.
 */
const focusButton = (around: HTMLElement | null) => around?.querySelector("button")?.focus();

export function Pane({ session, focused, grab, staying, onFocus, onCommand, extra }: PaneProps) {
  const env = useEnv();
  const { link, ui } = env;
  const view = env.view(session);
  const info = useStore(link.state, (s) => s.sessions[session]);
  const prefs = useStore(link.state, (s) => s.prefs);
  const box = useRef<HTMLDivElement>(null);
  /** 0: the find bar is closed. It goes up each time it is asked for, open or not. */
  const [finding, setFinding] = useState(0);
  const [menu, setMenu] = useState<MenuState>();
  const [paste, setPaste] = useState<{ text: string; answer(ok: boolean): void }>();

  // Always the current ones, though the view outlives every render.
  const live = useRef({ onCommand, onFocus });
  live.current = { onCommand, onFocus };

  useLayoutEffect(() => {
    view.hooks = {
      command: (c) => {
        if (c === "find") setFinding((n) => n + 1);
        else if (c === "clear") link.clear(session);
        else live.current.onCommand(c);
      },
      menu: (at) => setMenu({ at, parts: [] }),
      confirmPaste: (text) => new Promise((answer) => setPaste({ text, answer })),
      toast: (m) => env.toast(m),
      focused: () => live.current.onFocus?.(),
    };
    view.mount(box.current!);
    return () => {
      view.hooks = undefined;
      view.unmount();
    };
  }, [view, link, session, env]);

  useEffect(() => {
    if (focused && !staying?.current) view.focus();
  }, [view, focused, grab, staying]);

  const answer = (ok: boolean) => {
    paste?.answer(ok);
    setPaste(undefined);
  };

  const parts = (): MenuPart[] => [
    { label: "Copy", icon: <Copy />, hint: keyLabel("Ctrl+C", "⌘C"), disabled: !view.term.hasSelection(), run: () => void view.copy() },
    { label: "Paste", icon: <ClipboardPaste />, hint: keyLabel("Ctrl+V", "⌘V"), run: () => void view.pasteFromClipboard() },
    { label: "Select all", icon: <TextSelect />, run: () => view.term.selectAll() },
    { label: "Copy everything", icon: <CopyCheck />, run: () => void view.copyAll() },
    "line",
    { label: "Find", icon: <Search />, hint: keyLabel("Ctrl+Shift+F", "⌘F"), run: () => setFinding((n) => n + 1) },
    { label: "Clear", icon: <Eraser />, hint: keyLabel("Alt+Shift+K", "⌘K"), run: () => link.clear(session) },
    ...(extra ?? []),
  ];

  const background = schemeFor(prefs.scheme).background;
  return (
    <div className="dt-pane" data-focused={focused} style={{ background }}>
      <div ref={box} className="dt-box" />
      <Overlay view={view} />
      {finding > 0 && (
        <FindBar
          view={view}
          asked={finding}
          onClose={() => {
            setFinding(0);
            view.endFind();
            view.focus();
          }}
        />
      )}
      {info?.status === "exited" && (
        <div className="dt-ended" role="status">
          <span className="dt-dot" data-bad={!!info.error || info.exitCode !== 0} />
          <span className="dt-grow">
            {info.error ? `Could not start ${info.shellLabel}: ${info.error}` : `${info.shellLabel} ended with code ${info.exitCode ?? "unknown"}`}
          </span>
          <ui.Button size="sm" leftIcon={<RotateCw className="size-3.5" />} onClick={() => (link.restart(session), view.focus())}>
            Start again
          </ui.Button>
          <ui.Button size="sm" variant="ghost" onClick={() => void link.end(session)}>
            Close
          </ui.Button>
        </div>
      )}
      {menu && <Menu {...menu} parts={parts()} onClose={() => setMenu(undefined)} />}
      {paste && (
        <ui.Dialog
          open
          onClose={() => answer(false)}
          title={`Paste ${paste.text.trimEnd().split(/\r\n|\r|\n/).length} lines?`}
          icon={<ClipboardPaste className="size-4" />}
          description="This program runs each line as soon as it arrives."
          footer={
            <>
              <ui.Button
                variant="ghost"
                onClick={() => {
                  link.setPrefs({ confirmPaste: false });
                  answer(true);
                }}
              >
                Paste, and don't ask again
              </ui.Button>
              <span ref={focusButton} style={{ display: "contents" }}>
                <ui.Button onClick={() => answer(false)}>Cancel</ui.Button>
              </span>
              <ui.Button variant="primary" onClick={() => answer(true)}>
                Paste
              </ui.Button>
            </>
          }
        >
          <pre className="dt dt-preview">{paste.text.slice(0, 5000)}</pre>
        </ui.Dialog>
      )}
      <TouchKeys view={view} onMenu={(at) => setMenu({ at, parts: [] })} />
    </div>
  );
}

function Overlay({ view }: { view: TermView }) {
  const { size, bell } = useStore(view.flash, (f) => f);
  return (
    <>
      {size && <div className="dt-size">{size}</div>}
      {/* Keyed, so that each bell plays from the start. */}
      {bell > 0 && <div key={bell} className="dt-bell" />}
    </>
  );
}

function FindBar({ view, asked, onClose }: { view: TermView; asked: number; onClose(): void }) {
  const { IconButton } = useEnv().ui;
  const [text, setText] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [regex, setRegex] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    input.current!.focus();
    input.current!.select();
  }, [asked]);
  const { index, count } = useStore(view.found, (f) => f);
  const go = useCallback(
    (back: boolean, typing = false) => view.find(text, { back, matchCase, regex, typing }),
    [view, text, matchCase, regex],
  );
  useEffect(() => go(false, true), [go]);
  return (
    <div
      className="dt-find"
      role="search"
      onKeyDown={(e) => {
        if (e.key === "Enter") go(e.shiftKey);
        else if (e.key === "Escape") onClose();
        else return;
        e.preventDefault();
        // Escape would otherwise leave the page as well.
        e.stopPropagation();
      }}
    >
      <Search className="dt-icon" />
      <input
        ref={input}
        aria-label="Find in this terminal"
        placeholder="Find"
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <span className="dt-count" data-none={!!text && !count}>
        {text ? (count ? `${index + 1}/${count}` : "none") : ""}
      </span>
      <IconButton tip="Match case" active={matchCase} aria-pressed={matchCase} onClick={() => setMatchCase(!matchCase)}>
        <CaseSensitive />
      </IconButton>
      <IconButton tip="Regular expression" active={regex} aria-pressed={regex} onClick={() => setRegex(!regex)}>
        <Regex />
      </IconButton>
      <IconButton tip="Previous (Shift+Enter)" disabled={!count} onClick={() => go(true)}>
        <ArrowUp />
      </IconButton>
      <IconButton tip="Next (Enter)" disabled={!count} onClick={() => go(false)}>
        <ArrowDown />
      </IconButton>
      <IconButton tip="Close (Esc)" onClick={onClose}>
        <X />
      </IconButton>
    </div>
  );
}

/** The keys a phone's keyboard does not have. Shown by the stylesheet, on a touch screen only. */
function TouchKeys({ view, onMenu }: { view: TermView; onMenu(at: { x: number; y: number }): void }) {
  const { Button } = useEnv().ui;
  const sticky = useStore(view.sticky, (s) => s);
  const key = (label: string, press: () => void, pressed?: boolean) => (
    <Button key={label} size="sm" variant={pressed ? "primary" : "ghost"} aria-pressed={pressed} onClick={press}>
      {label}
    </Button>
  );
  return (
    // Not letting the press take the focus is what keeps the keyboard up.
    <div className="dt-keys" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      {key("Esc", () => view.press("\x1b"))}
      {key("Tab", () => view.press("\t"))}
      {key("Ctrl", () => view.sticky.set(({ ctrl }) => ({ ctrl: !ctrl })), sticky.ctrl)}
      {key("Alt", () => view.sticky.set(({ alt }) => ({ alt: !alt })), sticky.alt)}
      {key("^C", () => view.press("\x03"))}
      {key("↑", () => view.press({ cursor: "A" }))}
      {key("↓", () => view.press({ cursor: "B" }))}
      {key("←", () => view.press({ cursor: "D" }))}
      {key("→", () => view.press({ cursor: "C" }))}
      {["|", "~", "/", "-"].map((c) => key(c, () => view.press(c)))}
      {key("Paste", () => void view.pasteFromClipboard())}
      {key("More", () => onMenu({ x: innerWidth, y: innerHeight - 60 }))}
    </div>
  );
}

/** What stands in a terminal's place while it is in a window of its own. */
export function PoppedOut({ session, background }: { session: string; background: string }) {
  const { ui, popouts } = useEnv();
  return (
    <div className="dt-pane dt-away" style={{ background }}>
      <SquareArrowOutUpRight />
      <p>This terminal is in its own window.</p>
      <div>
        <ui.Button size="sm" variant="primary" onClick={() => popouts!.front(session)}>
          Show the window
        </ui.Button>
        <ui.Button size="sm" onClick={() => popouts!.back(session)}>
          Bring it back
        </ui.Button>
      </div>
    </div>
  );
}

