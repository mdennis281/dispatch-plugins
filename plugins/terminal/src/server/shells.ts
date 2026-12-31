/** Which shells this machine has, and how each is started. */
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, delimiter, join } from "node:path";
import type { ShellInfo } from "../protocol.js";

export interface Shell extends ShellInfo {
  file: string;
  args: string[];
}

export interface Machine {
  platform: NodeJS.Platform;
  env: NodeJS.ProcessEnv;
  exists(path: string): boolean;
  /** Installed WSL distributions; [] when there is no WSL. */
  wsl(): Promise<string[]>;
  /** /etc/shells, or "". */
  etcShells(): string;
}

export const thisMachine: Machine = {
  platform: process.platform,
  env: process.env,
  exists: existsSync,
  wsl: () =>
    new Promise((resolve) => {
      execFile("wsl.exe", ["--list", "--quiet"], { encoding: "buffer", timeout: 4000, windowsHide: true }, (err, stdout) =>
        resolve(err ? [] : parseWslList(stdout)),
      );
    }),
  etcShells: () => {
    try {
      return readFileSync("/etc/shells", "utf8");
    } catch {
      return "";
    }
  },
};

/** wsl.exe writes UTF-16 unless WSL_UTF8 is set. Docker's own distributions have no shell to offer. */
export function parseWslList(out: Buffer): string[] {
  const text = out.includes(0) ? out.toString("utf16le") : out.toString("utf8");
  return text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^docker-desktop/i.test(l));
}

/** A command line into its words. Double quotes group; there are no escapes, so a Windows path is safe. */
export function splitCommand(line: string): string[] {
  return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2] ?? "").filter(Boolean);
}

function onPath(m: Machine, name: string): string | undefined {
  const path = Object.entries(m.env).find(([k]) => k.toLowerCase() === "path")?.[1] ?? "";
  const sep = m.platform === "win32" ? ";" : m.platform === process.platform ? delimiter : ":";
  return path
    .split(sep)
    .filter(Boolean)
    .map((dir) => join(dir, name))
    .find((p) => m.exists(p));
}

const first = (m: Machine, ...paths: Array<string | undefined>) => paths.find((p): p is string => !!p && m.exists(p));

async function windowsShells(m: Machine): Promise<Shell[]> {
  const { env } = m;
  const files = env.ProgramFiles ?? "C:\\Program Files";
  const system = join(env.SystemRoot ?? "C:\\Windows", "System32");
  const local = env.LOCALAPPDATA ?? "";
  const out: Shell[] = [];
  const pwsh = first(m, join(files, "PowerShell", "7", "pwsh.exe"), onPath(m, "pwsh.exe"), join(local, "Microsoft", "WindowsApps", "pwsh.exe"));
  if (pwsh) out.push({ id: "pwsh", label: "PowerShell", kind: "powershell", file: pwsh, args: ["-NoLogo"] });
  const old = first(m, join(system, "WindowsPowerShell", "v1.0", "powershell.exe"));
  if (old) out.push({ id: "powershell", label: "Windows PowerShell", kind: "powershell", file: old, args: ["-NoLogo"] });
  const git = first(
    m,
    join(files, "Git", "bin", "bash.exe"),
    join(local, "Programs", "Git", "bin", "bash.exe"),
    env.USERPROFILE && join(env.USERPROFILE, "scoop", "apps", "git", "current", "bin", "bash.exe"),
  );
  if (git) out.push({ id: "git-bash", label: "Git Bash", kind: "bash", file: git, args: ["--login", "-i"] });
  const cmd = first(m, env.ComSpec, join(system, "cmd.exe"));
  if (cmd) out.push({ id: "cmd", label: "Command Prompt", kind: "cmd", file: cmd, args: [] });
  const wsl = first(m, join(system, "wsl.exe"));
  if (wsl) {
    for (const name of await m.wsl()) out.push({ id: `wsl:${name}`, label: name, kind: "linux", file: wsl, args: ["-d", name] });
  }
  return out;
}

const KINDS: Record<string, ShellInfo["kind"]> = { bash: "bash", zsh: "zsh", fish: "fish", pwsh: "powershell" };

function posixShells(m: Machine): Shell[] {
  const listed = m
    .etcShells()
    .split("\n")
    .map((l) => l.trim())
    // Debian names /bin/sh first. It is the last resort, below, unless it is the person's own.
    .filter((l) => l.startsWith("/") && basename(l) !== "sh");
  // The person's own first, so that it is the default.
  const paths = [m.env.SHELL, ...listed, "/bin/zsh", "/bin/bash", "/bin/sh"];
  const byName = new Map<string, Shell>();
  for (const file of paths) {
    if (!file) continue;
    const id = basename(file);
    // In /etc/shells, but not shells to sit in.
    if (/^(rbash|dash|tmux|screen|nologin|false|git-shell)$/.test(id) || byName.has(id) || !m.exists(file)) continue;
    // /bin/sh only where there is nothing better.
    if (id === "sh" && byName.size) continue;
    byName.set(id, {
      id,
      label: id,
      kind: KINDS[id] ?? "other",
      file,
      // A Mac app is not started from a login shell, so without -l a terminal has no
      // Homebrew on its PATH. Terminal.app does the same; on Linux nothing does.
      args: m.platform === "darwin" && KINDS[id] && id !== "pwsh" ? ["-l"] : [],
    });
  }
  return [...byName.values()];
}

export async function findShells(m: Machine, custom: string): Promise<Shell[]> {
  const found = m.platform === "win32" ? await windowsShells(m) : posixShells(m);
  const [file, ...args] = splitCommand(custom);
  if (file) {
    const label = basename(file.replaceAll("\\", "/")).replace(/\.exe$/i, "");
    found.push({ id: "custom", label, kind: KINDS[label.toLowerCase()] ?? "other", file, args });
  }
  return found;
}

/** The one asked for, else the preferred one, else the first. An id that is gone falls through. */
export function pickShell(shells: Shell[], ...ids: Array<string | undefined>): Shell | undefined {
  for (const id of ids) {
    const hit = id && shells.find((s) => s.id === id);
    if (hit) return hit;
  }
  return shells[0];
}
