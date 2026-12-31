# Terminal

A real terminal in Dispatch, as a page under **Controls**. Shells run on the machine Dispatch runs on, each on a PTY of its own, so everything works that works in a terminal: vim, htop, colours, prompts, Ctrl+C.

- **Tabs and splits**, kept per project. Drag tabs to reorder them, drag the line between two panes to size them, double-click a tab to rename it.
- **Any terminal in a window of its own.** The window outlives a reload of the app, and closing it brings the terminal back to its tab.
- **Sessions outlive the page.** Leave it, reload it, or open it on another device: the screen, the scrollback and the running program are as they were. They end when you close them, when the shell exits, or when Dispatch stops.
- **Copy and paste** the way each platform does it, plus a right-click menu, copy on select, and OSC 52 (vim and tmux on the far side of an ssh copying to your clipboard, while its terminal is on screen). Pasting several lines into a shell that would run each one as it lands asks first.
- **Search** in the scrollback, clickable links (Ctrl/⌘+click), themes, and a row of the keys a phone's keyboard lacks.
- The shells it finds: PowerShell, Windows PowerShell, Git Bash, Command Prompt and every WSL distribution on Windows; your login shell and the rest of `/etc/shells` on macOS and Linux. Add one of your own under Settings → Plugins → Terminal → Custom shell.

## Install

Settings → Plugins → Inspect from URL → `https://github.com/mdennis281/dispatch-plugins`, tick **Terminal**, and restart Dispatch. It needs a Dispatch with plugin pages (31 December 2026 or newer); on an older one it says so and does nothing else.

## Keys

| | Windows, Linux | Mac |
|---|---|---|
| Copy / paste | Ctrl+C with a selection, Ctrl+Shift+C / Ctrl+V | ⌘C / ⌘V |
| Find | Ctrl+Shift+F | ⌘F |
| Clear | Alt+Shift+K | ⌘K |
| New terminal | Alt+Shift+N | ⌥⇧N |
| Split right / down | Alt+Shift+D / S | ⌥⇧D / S |
| Next pane | Alt+Shift+O | ⌥⇧O |
| Previous / next tab, tab 1–9 | Alt+Shift+[ / ], Alt+Shift+1–9 | ⌥⇧[ / ], ⌥⇧1–9 |
| Close | Alt+Shift+W | ⌥⇧W |
| Font size | Ctrl+= / Ctrl+- / Ctrl+0 | ⌘= / ⌘- / ⌘0 |

Every other key goes to the shell. Ctrl+V is paste, so in vim use Ctrl+Q for a block selection.

## Who can use it

Anybody who can use it has a shell as the user Dispatch runs as. That is an owner or a member who is signed in, which are the people who can already run commands through a chat. Read-only accounts and integration tokens are refused by Dispatch before they reach the plugin, and so are requests from other sites' pages. A stream is ended and reopened every five minutes, so signing somebody out also ends what they were watching.

## Limits

- Stopping or restarting Dispatch, updating it included, ends every terminal. Use tmux in one for work that must survive that.
- On Linux the bundled PTY needs glibc; Alpine (musl) is not supported.
- Two devices on one terminal share its size. The one used last decides.
- 40 terminals at a time, three of them in windows of their own. Each window keeps a connection open, and a browser allows six to one server.

## How it works

`src/server/session.ts` runs each shell under [node-pty](https://github.com/microsoft/node-pty) and keeps its screen in a headless xterm. A page that opens is sent that screen and then the output as it comes; one that lost its connection is sent only what it missed; one that reads slower than a program prints skips ahead rather than falling behind. The same headless screen answers a program's questions about the terminal, so that two pages never answer twice.

A page has one stream for all its terminals (`src/server/hub.ts`, `src/client/link.ts`). It is a long HTTP response, because that is what a plugin's route can serve.

`native/` holds node-pty prebuilt for six platforms, taken unchanged from npm (`@lydell/node-pty-*`, which is node-pty split by platform, with Linux builds) minus debug symbols. `native/SOURCES.json` names the version and the hash of every file, and a test checks them. To move the version, edit `scripts/fetch-native.mjs` and run `pnpm fetch-native`. The addon is loaded from a copy in the user's cache directory, because Windows locks a loaded one and that would block updating the plugin.

## Develop

```bash
pnpm --filter @dispatch-plugins/terminal typecheck
pnpm --filter @dispatch-plugins/terminal build     # server/index.js, client/index.js, client/window.{html,js}
pnpm --filter @dispatch-plugins/terminal test
```

Commit what `build` writes: Dispatch installs the directory as it is.
