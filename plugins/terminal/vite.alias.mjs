// @xterm/headless 6.0.0 names a `module` file its package does not contain, so
// every bundler fails on it. This is the file it means.
import { createRequire } from "node:module";

export const alias = {
  "@xterm/headless": createRequire(import.meta.url).resolve("@xterm/headless").replace(/\.js$/, ".mjs"),
};
