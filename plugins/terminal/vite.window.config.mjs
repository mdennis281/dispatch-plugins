// src/window.tsx → client/window.js, and window/window.html beside it: the
// pop-out. It is a page of its own, with no Dispatch app and so no host React
// in it, which is why this one build carries its own.
//
// Runs AFTER the client build, which empties client/; this must not.
import { resolve } from "node:path";
import { dirOf } from "@dispatch/plugin-sdk/vite";

const root = dirOf(import.meta.url);

export default {
  root,
  publicDir: resolve(root, "window"),
  esbuild: { jsx: "automatic" },
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    outDir: resolve(root, "client"),
    emptyOutDir: false,
    minify: false,
    lib: { entry: resolve(root, "src/window.tsx"), formats: ["es"], fileName: () => "window.js" },
  },
};
