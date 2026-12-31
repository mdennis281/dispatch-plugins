// src/server.ts → server/index.js: one Node ES module with xterm's headless
// terminal inlined. node-pty is NOT inlined: it is a native addon that also
// starts a worker and a helper process from files beside it, so it ships whole
// in native/ and is loaded from a copy (src/server/native.ts).
import { dirOf, dispatchServerBuild } from "@dispatch/plugin-sdk/vite";
import { alias } from "./vite.alias.mjs";

export default { ...dispatchServerBuild({ root: dirOf(import.meta.url), entry: "src/server.ts" }), resolve: { alias } };
