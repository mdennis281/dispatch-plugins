/** The routes, against the test context. What the stream carries is hub.test.ts. */
import { readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createTestContext } from "@dispatch/plugin-sdk/testing";
import type { SessionInfo } from "../src/protocol.js";
import plugin, { activateWith } from "../src/server.js";
import { fakeModule } from "./helpers.js";

afterEach(() => void plugin.deactivate?.());

function rig() {
  const t = createTestContext({
    id: "terminal",
    capabilities: ["routes", "ui"],
    settings: {},
    settingsSchema: JSON.parse(readFileSync(new URL("../settings.schema.json", import.meta.url), "utf8")) as Record<string, unknown>,
  });
  const pty = fakeModule();
  activateWith(t.ctx, () => pty);
  const post = (path: string, body: unknown) => t.routes.call("POST", path, { body });
  const start = async () => (await post("/sessions", { project: "p1", cols: 80, rows: 24 })).body as SessionInfo;
  return { t, pty, post, start };
}

describe("routes", () => {
  it("starts, types into, sizes, names and closes a terminal", async () => {
    const { t, pty, post, start } = rig();
    const s = await start();
    expect(s).toMatchObject({ projectId: "p1", cols: 80, rows: 24, status: "running" });
    expect(t.emitted).toHaveLength(1);
    await post(`/sessions/${s.id}/input`, { d: "ls\r", page: "a", seq: 1 });
    expect(pty.last().typed).toEqual(["ls\r"]);
    await post(`/sessions/${s.id}/resize`, { cols: 100, rows: 1e9 });
    expect(pty.last().sizes).toEqual([[100, 500]]);
    await post(`/sessions/${s.id}/rename`, { name: "  build " });
    const { body } = await t.routes.call("GET", "/sessions");
    expect((body as { sessions: SessionInfo[] }).sessions).toMatchObject([{ id: s.id, name: "build", cols: 100 }]);
    await post(`/sessions/${s.id}/close`, {});
    expect(pty.last().killed).toBe(true);
    expect(((await t.routes.call("GET", "/sessions")).body as { sessions: unknown[] }).sessions).toEqual([]);
    expect(await post(`/sessions/${s.id}/input`, { d: "x", page: "a", seq: 2 })).toMatchObject({ status: 404 });
  });

  it("starts in the project's directory, and at home for Global", async () => {
    const { t, post } = rig();
    Object.assign(t.ctx.projects, { get: async (id: string) => ({ id, name: id, repoPath: tmpdir() }) });
    const cwd = async (project: string) => ((await post("/sessions", { project, cols: 80, rows: 24 })).body as SessionInfo).cwd;
    expect(await cwd("p1")).toBe(tmpdir());
    expect(await cwd("__global__")).toBe(homedir());
  });

  it("refuses what is not JSON, and what is not a size", async () => {
    const { t, post } = rig();
    expect(await t.routes.call("POST", "/sessions", { body: "project=p1" })).toMatchObject({ status: 400 });
    expect(await post("/sessions", { cols: 80, rows: 24 })).toMatchObject({ status: 400 });
    expect(await post("/sessions", { project: "p1", cols: 0, rows: 24 })).toMatchObject({ status: 400 });
    expect(await post("/sessions", { project: "p1", cols: 80.5, rows: 24 })).toMatchObject({ status: 400 });
  });

  it("stops at a number of terminals", async () => {
    const { post, start, pty } = rig();
    for (let i = 0; i < 40; i++) await start();
    expect(await post("/sessions", { project: "p1", cols: 80, rows: 24 })).toMatchObject({ status: 409 });
    void plugin.deactivate?.();
    expect(pty.made.every((p) => p.killed)).toBe(true);
  });

  it("stops there when they are all asked for at once", async () => {
    const { post, pty } = rig();
    const all = await Promise.all(Array.from({ length: 60 }, () => post("/sessions", { project: "p1", cols: 80, rows: 24 })));
    expect(all.filter((r) => r.status === 409)).toHaveLength(20);
    expect(pty.made).toHaveLength(40);
  });

  it("keeps a setting the schema allows, and says why it refuses another", async () => {
    const { t, post } = rig();
    expect(await post("/prefs", { fontSize: 15 })).toMatchObject({ status: 200 });
    expect(t.ctx.settings.get()).toMatchObject({ fontSize: 15 });
    expect(await post("/prefs", { fontSize: 900 })).toMatchObject({ status: 400 });
    expect(await post("/prefs", { fontSize: 16, customShell: "evil" })).toMatchObject({ status: 403 });
    expect(t.ctx.settings.get()).toMatchObject({ fontSize: 15 });
    expect(t.ctx.settings.get()).not.toMatchObject({ customShell: "evil" });
  });

  it("says on the page that this platform has no build, and stays up", async () => {
    const t = createTestContext({ id: "terminal", capabilities: ["routes", "ui"] });
    activateWith(t.ctx, () => {
      throw new Error("Terminal has no build for plan9-mips.");
    });
    const res = await t.routes.call("POST", "/sessions", { body: { project: "p", cols: 80, rows: 24 } });
    expect(res).toMatchObject({ status: 500, body: { error: expect.stringContaining("plan9-mips") } });
  });
});
