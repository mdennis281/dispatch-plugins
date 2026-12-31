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
import { chmodSync, cpSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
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
  mkdirSync(root, { recursive: true, mode: 0o700 });
  // Before anything else, so that another Dispatch sweeping now leaves this copy alone.
  writeFileSync(join(root, `${want}.${process.pid}${IN_USE}`), "");
  if (!good()) {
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

/** Beside the copies, `<copy>.<pid>.in-use`: a process that has loaded that copy. Not inside, where it would change the hash. */
const IN_USE = ".in-use";

function runs(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Old copies that no running Dispatch uses. Two of them can be on different
 * versions, and a copy is read again with every terminal: on a Mac its
 * spawn-helper, on Windows its worker.
 */
function sweep(root: string, keep: string): void {
  const names = readdirSync(root);
  const used = new Set([keep]);
  for (const name of names) {
    if (!name.endsWith(IN_USE)) continue;
    const [copy, pid] = name.split(".");
    if (runs(Number(pid))) used.add(copy!);
    else rmSync(join(root, name), { force: true });
  }
  for (const name of names) {
    if (used.has(name) || name.endsWith(IN_USE)) continue;
    const path = join(root, name);
    try {
      // A copy being made right now is not an old one.
      if (Date.now() - statSync(path).mtimeMs > 24 * 60 * 60 * 1000) rmSync(path, { recursive: true, force: true });
    } catch {
      /* in use */
    }
  }
}

/**
 * Everything node-pty still holds for a shell that has exited. On Windows it
 * lets go of nothing by itself: a worker thread, the pipe that is typed into
 * and, kept alive by that pipe, a conhost.exe stay for every shell that ended.
 *
 * `kill` ends the worker. It would also look up what shares a console with the
 * shell's pid and kill all of it, but that pid is free by now and may be
 * somebody else's, so it is taken away first. The pipe has no public way to
 * close it. The version of node-pty is pinned, and test/native.test.ts checks
 * that this still works on it.
 *
 * `killed` says that `kill` has been called already, and then only the pipe is
 * left to close. That call may still be waiting for its list, and falls back on
 * the pid if none comes: were it 0 by then, Windows would take it to mean this
 * process, and Dispatch would end itself.
 */
export function release(pty: Pty, killed: boolean): void {
  if (process.platform !== "win32") return;
  const agent = (pty as { _agent?: { _innerPid: number; inSocket: { destroy(): void } } })._agent;
  if (!killed) {
    if (agent) agent._innerPid = 0;
    try {
      pty.kill();
    } catch {
      /* already gone */
    }
  }
  agent?.inSocket.destroy();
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
