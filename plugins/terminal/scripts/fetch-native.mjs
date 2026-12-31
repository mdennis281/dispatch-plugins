#!/usr/bin/env node
/**
 * Fill native/<platform>-<arch>/ with prebuilt node-pty, one directory per
 * platform, and record exactly what was fetched in native/SOURCES.json.
 *
 * WHY COMMITTED BINARIES. Dispatch installs a plugin by copying its directory:
 * nothing is built and no npm install runs, so a native addon has to be in the
 * repository. `@lydell/node-pty-*` is node-pty itself, split per platform; the
 * official package ships no Linux build.
 *
 * Run it only to move the version: edit VERSION, run `pnpm fetch-native`, and
 * commit the result. The tarballs are checked against npm's own integrity, and
 * test/native.test.ts checks the committed files against SOURCES.json.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "1.2.0-beta.19";
const PLATFORMS = ["win32-x64", "win32-arm64", "darwin-x64", "darwin-arm64", "linux-x64", "linux-arm64"];
/**
 * Debug symbols (10 MB a platform) and the redistributable ConPTY, which is
 * only used with `useConptyDll`; Windows has its own.
 */
const LEFT_OUT = (path) => /\.pdb$/.test(path) || /[\\/]conpty[\\/]/.test(path) || /[\\/]conpty$/.test(path);

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "native");
const scratch = mkdtempSync(join(tmpdir(), "node-pty-"));

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

try {
  const sources = await Promise.all(
    PLATFORMS.map(async (platform) => {
      const name = `@lydell/node-pty-${platform}`;
      const meta = await (await fetch(`https://registry.npmjs.org/${name}/${VERSION}`)).json();
      const tarball = Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer());
      const [algorithm, want] = meta.dist.integrity.split(/-(.*)/s);
      if (createHash(algorithm).update(tarball).digest("base64") !== want) throw new Error(`${name}: integrity mismatch`);
      const dir = join(scratch, platform);
      mkdirSync(dir);
      writeFileSync(join(dir, "p.tgz"), tarball);
      // Relative, in its own cwd: GNU tar reads `C:` in a path as a host name.
      execFileSync("tar", ["-xzf", "p.tgz"], { cwd: dir });
      const dest = join(root, platform);
      rmSync(dest, { recursive: true, force: true });
      cpSync(join(dir, "package"), dest, { recursive: true, filter: (src) => !LEFT_OUT(relative(dir, src)) });
      const files = Object.fromEntries(
        walk(dest)
          .map((f) => [relative(dest, f).replaceAll("\\", "/"), f])
          .sort(([a], [b]) => (a < b ? -1 : 1))
          // Hashed as committed: .gitattributes checks text out with LF.
          .map(([rel, f]) => [rel, createHash("sha256").update(readFileSync(f)).digest("hex")]),
      );
      return [platform, { package: `${name}@${VERSION}`, integrity: meta.dist.integrity, files }];
    }),
  );
  writeFileSync(join(root, "SOURCES.json"), JSON.stringify(Object.fromEntries(sources), null, 2) + "\n");
  console.log(`native/: ${VERSION} for ${PLATFORMS.join(", ")}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
