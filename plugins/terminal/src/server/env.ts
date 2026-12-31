/**
 * The environment a terminal starts with: the server's, minus what is only
 * true of the server.
 *
 * Dispatch's own variables have to go. A dev server started in a terminal that
 * inherits DISPATCH_DATA_DIR runs on the installed app's data, and one that
 * inherits DISPATCH_IPC exits when its stdin closes. So do the marks that a
 * package manager or a Claude Code session leaves on its children: with
 * CLAUDECODE set, `claude` in a terminal refuses to start as nested.
 */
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
  /^(lines|columns|term|colorterm|term_program|term_program_version|wt_session|wt_profile_id|tmux|tmux_pane|vte_version)$/i,
];

export function terminalEnv(parent: NodeJS.ProcessEnv, version: string, platform = process.platform): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(parent)) {
    if (value !== undefined && !DROP.some((re) => re.test(key))) env[key] = value;
  }
  env.TERM = "xterm-256color";
  env.COLORTERM = "truecolor";
  env.TERM_PROGRAM = "Dispatch";
  env.TERM_PROGRAM_VERSION = version;
  // A service started by launchd or systemd has no locale, and then a shell prints
  // every accented letter as two question marks.
  if (platform !== "win32" && !env.LC_ALL && !env.LC_CTYPE && !env.LANG) {
    env.LANG = platform === "darwin" ? "en_US.UTF-8" : "C.UTF-8";
  }
  return env;
}
