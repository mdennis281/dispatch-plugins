import { defineConfig } from "vitest/config";
import { alias } from "./vite.alias.mjs";

export default defineConfig({
  resolve: { alias },
  // Real shells are started, and a cold PowerShell on a busy machine is slow.
  test: { testTimeout: 30_000 },
});
