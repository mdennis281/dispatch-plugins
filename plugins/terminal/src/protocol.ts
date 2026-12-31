/** What the two halves say to each other. Types and constants only: both bundles carry this file. */

export interface ShellInfo {
  /** Stable, because `defaultShell` stores it: "pwsh", "git-bash", "wsl:Ubuntu". */
  id: string;
  label: string;
  kind: "powershell" | "cmd" | "bash" | "zsh" | "fish" | "linux" | "other";
}

export interface SessionInfo {
  id: string;
  projectId: string;
  shell: string;
  shellLabel: string;
  shellKind: ShellInfo["kind"];
  /** What the program in it calls itself (OSC 0/2). Empty until one does. */
  title: string;
  /** What a person called it. Wins over `title`. */
  name?: string;
  cwd: string;
  cols: number;
  rows: number;
  status: "running" | "exited";
  exitCode?: number;
  /** Why it never started, when it didn't. */
  error?: string;
  createdAt: number;
}

export interface Prefs {
  defaultShell: string;
  customShell: string;
  scheme: string;
  fontSize: number;
  fontFamily: string;
  cursorStyle: "bar" | "block" | "underline";
  cursorBlink: boolean;
  copyOnSelect: boolean;
  rightClick: "menu" | "paste";
  confirmPaste: boolean;
  scrollback: number;
}

export const DEFAULT_PREFS: Prefs = {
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
  scrollback: 5000,
};

export interface HostState {
  shells: ShellInfo[];
  /** The one a plain "new terminal" starts. */
  defaultShell: string;
  /** Set on Windows: xterm lays out ConPTY's output differently by build. */
  windowsBuild?: number;
}

/** What a session's own colour queries (OSC 10/11/12) are answered with. */
export interface Colors {
  fg: string;
  bg: string;
  cursor: string;
}

/** One line of JSON each, on `POST /stream`. Offsets count the characters a session has ever printed. */
export type Frame =
  | { t: "hello"; view: string; sessions: SessionInfo[]; prefs: Prefs; host: HostState }
  | { t: "prefs"; prefs: Prefs; host: HostState }
  /** The whole screen and scrollback, as of offset `n`. Replaces whatever the view has. */
  | { t: "snap"; s: string; cols: number; rows: number; d: string; n: number }
  /** More output, up to offset `n`. */
  | { t: "o"; s: string; d: string; n: number }
  /** In order with the output: what follows was laid out for this size. */
  | { t: "size"; s: string; cols: number; rows: number }
  | { t: "info"; session: SessionInfo }
  | { t: "gone"; s: string }
  /** Output, or a bell, in a session this view is not attached to. */
  | { t: "act"; s: string; bell?: true }
  | { t: "bell"; s: string }
  /** A program put this on the clipboard (OSC 52), as base64. Only to views that have the session on screen. */
  | { t: "copy"; s: string; d: string }
  | { t: "hb" }
  /** The server is ending this stream on purpose: open another at once. */
  | { t: "again" };

export interface Attach {
  s: string;
  /**
   * Resume from here, if the server still has it and the terminal still has the
   * size this page last drew it at. Absent, or not so: a snapshot.
   */
  from?: { n: number; cols: number; rows: number };
}

/** A view is dead after this long without a frame; the server sends one every third of it. */
export const SILENCE_MS = 45_000;

export const MAX_COLS = 1000;
export const MAX_ROWS = 500;
