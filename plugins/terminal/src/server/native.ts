/**
 * Loading node-pty.
 *
 * It is loaded from a COPY outside the plugin's directory. Windows locks a
 * loaded .node file, and Dispatch updates a plugin by replacing its directory
 * while the old one is still running, so loading in place would make every
 * update of this plugin fail until Dispatch was stopped by hand. On macOS the
 * copy also gives `spawn-helper` the executable bit that an unpacked archive
 * or a Windows checkout does not carry.
 *
 * The copy is named by its contents and checked before it is used, so a
 * half-written or altered one is made again rather than loaded.
 */
import { createHash, randomUUID } from "node:crypto";
import { chmodSync, cpSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";

export interface Disposable {
  dispose(): void;
}

/** The part of node-pty's IPty this plugin uses. */
export interface Pty {
  readonly pid: number;
  onData(fn: (data: string) => void): Disposable;
  onExit(fn: (e: { exitCode: number; signal?: number }) => void): Disposable;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  clear(): void;
  pause(): void;
  resume(): void;
  kill(signal?: string): void;
}

export interface PtyModule {
  spawn(
    file: string,
    args: string[],
    opts: { name?: string; cols: number; rows: number; cwd: string; env: Record<string, string> },
  ): Pty;
}

function filesIn(dir: string, prefix = ""): string[] {
  return readdirSync(join(dir, prefix), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? filesIn(dir, `${prefix}${e.name}/`) : [`${prefix}${e.name}`]))
    .sort();
}

function hashOf(dir: string): string {
  const hash = createHash("sha256");
  for (const file of filesIn(dir)) hash.update(file).update("\0").update(readFileSync(join(dir, file)));
  return hash.digest("hex").slice(0, 16);
}

/** Per user, and not the temp directory: on Linux anybody could put a file of ours there first. */
export function cacheRoot(env: NodeJS.ProcessEnv = process.env, platform = process.platform): string {
  if (platform === "win32") return join(env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "dispatch-terminal");
  if (platform === "darwin") return join(homedir(), "Library", "Caches", "dispatch-terminal");
  return join(env.XDG_CACHE_HOME || join(homedir(), ".cache"), "dispatch-terminal");
}

/** The path of a verified copy of `source`, made if there is none. */
export function materialize(source: string, root: string): string {
  const want = hashOf(source);
  const dest = join(root, want);
  const good = () => {
    try {
      return hashOf(dest) === want;
    } catch {
      return false;
    }
  };
  if (!good()) {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    // Beside it and renamed, so another Dispatch starting now never sees half of it.
    const part = join(root, `${want}.${randomUUID()}`);
    try {
      cpSync(source, part, { recursive: true });
      rmSync(dest, { recursive: true, force: true });
      renameSync(part, dest);
    } catch (err) {
      // The other one won. Its copy is as good as ours.
      if (!good()) throw err;
    } finally {
      rmSync(part, { recursive: true, force: true });
    }
  }
  for (const file of filesIn(dest)) {
    if (file.endsWith("spawn-helper")) chmodSync(join(dest, file), 0o755);
  }
  sweep(root, want);
  return dest;
}

/** Old copies, once nothing has them open. Windows refuses while something does, which is the point. */
function sweep(root: string, keep: string): void {
  for (const name of readdirSync(root)) {
    if (name === keep) continue;
    const path = join(root, name);
    try {
      // A copy being made right now is not an old one.
      if (Date.now() - statSync(path).mtimeMs > 24 * 60 * 60 * 1000) rmSync(path, { recursive: true, force: true });
    } catch {
      /* in use */
    }
  }
}

export function loadPty(pluginDir: string, root = cacheRoot()): PtyModule {
  const platform = `${process.platform}-${process.arch}`;
  const source = join(pluginDir, "native", platform);
  try {
    statSync(source);
  } catch {
    throw new Error(`Terminal has no build for ${platform}.`);
  }
  const dir = materialize(source, root);
  return createRequire(join(dir, "package.json"))(join(dir, "lib", "index.js")) as PtyModule;
}
