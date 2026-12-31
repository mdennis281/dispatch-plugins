import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { loadPty, materialize } from "../src/server/native.js";
import { terminalEnv } from "../src/server/env.js";
import { Session } from "../src/server/session.js";
import { findShells, pickShell, thisMachine } from "../src/server/shells.js";
import { events, until } from "./helpers.js";

const plugin = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = mkdtempSync(join(tmpdir(), "terminal-native-"));
afterAll(() => {
  try {
    rmSync(root, { recursive: true, force: true });
  } catch {
    /* Windows keeps the loaded addon until this process ends */
  }
});

const walk = (dir: string, prefix = ""): string[] =>
  readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(dir, `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  );

it("ships exactly the files that were fetched", () => {
  const sources = JSON.parse(readFileSync(join(plugin, "native", "SOURCES.json"), "utf8")) as Record<string, { files: Record<string, string> }>;
  expect(Object.keys(sources)).toHaveLength(6);
  for (const [platform, { files }] of Object.entries(sources)) {
    const dir = join(plugin, "native", platform);
    expect(walk(dir).sort()).toEqual(Object.keys(files).sort());
    for (const [file, sha] of Object.entries(files)) {
      expect(createHash("sha256").update(readFileSync(join(dir, file))).digest("hex"), `${platform}/${file}`).toBe(sha);
    }
  }
});

it("makes its copy again when somebody has changed it", () => {
  const source = join(plugin, "native", "linux-x64");
  const cache = join(root, "tampered");
  const dir = materialize(source, cache);
  writeFileSync(join(dir, "lib", "index.js"), "throw new Error('not node-pty')");
  expect(materialize(source, cache)).toBe(dir);
  expect(readFileSync(join(dir, "lib", "index.js"))).toEqual(readFileSync(join(source, "lib", "index.js")));
});

describe("a real shell", () => {
  it("runs a command, takes a resize, and dies when closed", async () => {
    const pty = loadPty(plugin, join(root, "live"));
    // cmd on Windows: it is there on every one, and starts in a tenth of PowerShell's time.
    const shell = pickShell(await findShells({ ...thisMachine, wsl: async () => [] }, ""), process.platform === "win32" ? "cmd" : "bash")!;
    const ev = events();
    const session = new Session({
      id: "real",
      projectId: "p",
      shell,
      cwd: root,
      cols: 80,
      rows: 24,
      scrollback: 1000,
      env: terminalEnv(process.env, "0"),
      pty,
      colors: () => undefined,
      events: ev,
    });
    expect(session.info.error).toBeUndefined();
    let all = "";
    const read = () => (all = session.log.since(session.log.start) ?? "");
    // Split, so that the echo of the command is not taken for its output.
    session.input(process.platform === "win32" ? "echo to^gether\r" : "echo to''gether\r", "t", 1);
    await until("the command's output", () => read().includes("together"));
    session.resize(100, 30);
    session.input(process.platform === "win32" ? "mode con\r" : "stty size\r", "t", 2);
    await until("the new size", () => (process.platform === "win32" ? /\b100\b/ : /30 100/).test(read()));
    expect((await session.snapshot()).data).toContain("together");
    session.close();
    expect(ev.gones).toEqual([session]);
    expect(all.length).toBeGreaterThan(0);
  });
});
