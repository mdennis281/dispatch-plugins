/**
 * The server half: shells on PTYs, and the routes the page drives them with.
 *
 * Everything here is a shell on this machine for whoever can call it. The
 * routes sit under /api/plugins/terminal/, which Dispatch opens to a signed-in
 * owner or member only: read-only accounts and integration tokens are refused
 * before they get here, and so is another site's page. That is the same reach
 * those accounts already have through a chat.
 */
import { randomUUID } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { homedir, release } from "node:os";
import type { ServerResponse } from "node:http";
import { definePlugin } from "@dispatch/plugin-sdk";
import type { PluginContext, PluginReply, PluginRequest } from "@dispatch/plugin-sdk";
import { DEFAULT_PREFS, MAX_COLS, MAX_ROWS } from "./protocol.js";
import type { Attach, Colors, HostState, Prefs } from "./protocol.js";
import { terminalEnv } from "./server/env.js";
import { Hub, type Sink } from "./server/hub.js";
import { loadPty, type PtyModule } from "./server/native.js";
import { Session } from "./server/session.js";
import { findShells, pickShell, thisMachine, type Shell } from "./server/shells.js";

/** A runaway script, not a person: every one of these is a process. */
const MAX_SESSIONS = 40;
/** Shells come and go rarely, and asking WSL takes a process. */
const SHELLS_FOR_MS = 60_000;
/** The page sends big pastes in pieces of 64 K; this is only what a request may not exceed. */
const MAX_INPUT = 1024 * 1024;

/**
 * What the page's own dialogs change. The rest stay with Dispatch's settings,
 * which are the owner's: `customShell` is a command everybody's terminals run.
 */
const PAGE_PREFS: ReadonlyArray<keyof Prefs> = [
  "defaultShell", "scheme", "fontSize", "cursorStyle", "cursorBlink", "copyOnSelect", "rightClick", "confirmPaste",
];

type Body = Record<string, unknown>;

class Refused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const isDir = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

const text = (v: unknown, max = 4096): string | undefined => (typeof v === "string" && v.length <= max ? v : undefined);

function whole(v: unknown, max: number, what: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) throw new Refused(400, `${what} must be a whole number above zero`);
  return Math.min(v, max);
}

function attachments(v: unknown): Attach[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 200).flatMap((a: Body) => {
    const s = text(a?.s, 100);
    const { n, cols, rows } = (a?.from ?? {}) as Body;
    const from = typeof n === "number" && typeof cols === "number" && typeof rows === "number" ? { n, cols, rows } : undefined;
    return s ? [{ s, ...(from ? { from } : {}) }] : [];
  });
}

function colorsOf(v: unknown): Colors | undefined {
  const c = v as Partial<Colors> | undefined;
  const fg = text(c?.fg, 32);
  const bg = text(c?.bg, 32);
  const cursor = text(c?.cursor, 32);
  return fg && bg && cursor ? { fg, bg, cursor } : undefined;
}

let running: Hub | undefined;

/** Dispatch's id for work that belongs to no project. */
const GLOBAL_PROJECT = "__global__";

/** `load` is a parameter so that the tests can put a fake shell under the real routes. */
export function activateWith(ctx: PluginContext, load: () => PtyModule): void {
  // Stored settings hold only what was changed, so the schema's defaults are ours to fill in.
  const prefs = (): Prefs => ({ ...DEFAULT_PREFS, ...ctx.settings.get<Partial<Prefs>>() });

  let found: { at: number; custom: string; shells: Promise<Shell[]> } | undefined;
  const shells = () => {
    const custom = prefs().customShell;
    if (!found || found.custom !== custom || Date.now() - found.at > SHELLS_FOR_MS) {
      found = { at: Date.now(), custom, shells: findShells(thisMachine, custom) };
    }
    return found.shells;
  };
  const windowsBuild = process.platform === "win32" ? Number(release().split(".")[2]) || 0 : undefined;
  const host = async (): Promise<HostState> => {
    const all = await shells();
    return {
      shells: all.map(({ id, label, kind }) => ({ id, label, kind })),
      defaultShell: pickShell(all, prefs().defaultShell)?.id ?? "",
      ...(windowsBuild === undefined ? {} : { windowsBuild }),
    };
  };

  const hub = new Hub({ prefs, host, changed: () => ctx.emit({ sessions: true }) });
  running = hub;
  ctx.settings.onChange(() => void hub.prefsChanged());

  // Loaded with the first terminal. A platform without a build then says so on the page,
  // where somebody is looking, rather than failing the plugin at start-up.
  let pty: PtyModule | undefined;

  const session = (req: PluginRequest) => {
    const s = hub.find((req.params as { id: string }).id);
    if (!s) throw new Refused(404, "that terminal is closed");
    return s;
  };

  /** Every write takes JSON, which another site's page cannot send without asking first. */
  const json = (fn: (body: Body, req: PluginRequest, reply: PluginReply) => unknown) => (req: PluginRequest, reply: PluginReply) =>
    answer(reply, () => {
      if (typeof req.body !== "object" || req.body === null) throw new Refused(400, "a JSON body is required");
      return fn(req.body as Body, req, reply);
    });
  const answer = async (reply: PluginReply, fn: () => unknown) => {
    try {
      return await fn();
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      return reply.code(err.status).send({ error: err.message });
    }
  };

  ctx.routes!((r) => {
    r.get("/sessions", () => Promise.resolve({ sessions: hub.list() }));

    r.post(
      "/sessions",
      json(async (body) => {
        const project = text(body.project, 200);
        if (!project) throw new Refused(400, "project is required");
        const cols = whole(body.cols, MAX_COLS, "cols");
        const rows = whole(body.rows, MAX_ROWS, "rows");
        const p = prefs();
        const shell = pickShell(await shells(), text(body.shell, 200), p.defaultShell);
        if (!shell) throw new Refused(500, "no shell was found on this machine");
        // Global is given a directory in Dispatch's own data. The page says "home", and means it.
        const repo = project === GLOBAL_PROJECT ? undefined : (await ctx.projects.get(project))?.repoPath;
        const wanted = [text(body.cwd), repo, homedir()];
        try {
          pty ??= load();
        } catch (err) {
          ctx.log.error("node-pty did not load", err);
          throw new Refused(500, `Terminals cannot run here: ${err instanceof Error ? err.message : String(err)}`);
        }
        // Last, with nothing awaited from here to `add`: requests sent together would all pass it.
        if (hub.size >= MAX_SESSIONS) throw new Refused(409, `${MAX_SESSIONS} terminals are open. Close one first.`);
        const s = new Session({
          id: randomUUID(),
          projectId: project,
          shell,
          cwd: wanted.find((d): d is string => !!d && existsSync(d) && isDir(d)) ?? homedir(),
          cols,
          rows,
          scrollback: p.scrollback,
          windowsBuild,
          env: terminalEnv(process.env, ctx.version),
          pty,
          colors: () => hub.colors,
          events: hub,
        });
        hub.add(s);
        return s.info;
      }),
    );

    r.post(
      "/sessions/:id/input",
      json((body, req) => {
        const data = text(body.d, MAX_INPUT);
        const page = text(body.page, 100);
        if (data === undefined || !page || typeof body.seq !== "number") throw new Refused(400, "d, page and seq are required");
        session(req).input(data, page, body.seq);
        return { ok: true };
      }),
    );
    r.post(
      "/sessions/:id/resize",
      json((body, req) => {
        session(req).resize(whole(body.cols, MAX_COLS, "cols"), whole(body.rows, MAX_ROWS, "rows"));
        return { ok: true };
      }),
    );
    r.post(
      "/sessions/:id/rename",
      json((body, req) => {
        session(req).rename((text(body.name, 200) ?? "").trim());
        return { ok: true };
      }),
    );
    r.post(
      "/sessions/:id/clear",
      json((_body, req) => {
        hub.clear(session(req));
        return { ok: true };
      }),
    );
    r.post(
      "/sessions/:id/restart",
      json((_body, req) => {
        session(req).restart();
        return { ok: true };
      }),
    );
    r.post(
      "/sessions/:id/close",
      json((_body, req) => {
        hub.find((req.params as { id: string }).id)?.close();
        return { ok: true };
      }),
    );

    r.post(
      "/prefs",
      json(async (body) => {
        const other = Object.keys(body).find((k) => !(PAGE_PREFS as readonly string[]).includes(k));
        if (other) throw new Refused(403, `${other} is changed under Settings → Plugins → Terminal`);
        // The schema is what checks it, and says what is wrong.
        await ctx.settings.set!(body).catch((err: unknown) => {
          throw new Refused(400, err instanceof Error ? err.message : String(err));
        });
        return { ok: true };
      }),
    );
    r.post(
      "/colors",
      json((body) => {
        hub.colors = colorsOf(body) ?? hub.colors;
        return { ok: true };
      }),
    );

    r.post(
      "/stream",
      json(async (body, _req, reply) => {
        hub.colors = colorsOf(body.colors) ?? hub.colors;
        const attach = attachments(body.attach);
        const { raw } = reply as unknown as { raw: ServerResponse; hijack(): void };
        // From here the response is ours: Fastify would wait for a payload and send it whole.
        (reply as unknown as { hijack(): void }).hijack();
        raw.writeHead(200, {
          "content-type": "application/x-ndjson; charset=utf-8",
          // no-transform, or a proxy that compresses holds the output back to do it.
          "cache-control": "no-cache, no-transform",
          "x-accel-buffering": "no",
        });
        raw.flushHeaders();
        raw.socket?.setNoDelay(true);
        let gone = false;
        let stop: (() => void) | undefined;
        // The response's close, not the request's, which comes as soon as its body is read.
        const over = () => {
          gone = true;
          stop?.();
        };
        raw.on("close", over);
        raw.on("error", over);
        const sink: Sink = {
          write: (chunk) => void raw.write(chunk),
          get writableLength() {
            return raw.writableLength;
          },
          onDrain: (fn) => void raw.on("drain", fn),
          end: () => void raw.end(),
        };
        stop = await hub.open(sink, attach);
        if (gone) stop();
      }),
    );
    r.post(
      "/views/:view/attach",
      json((body, req) => {
        const view = hub.view((req.params as { view: string }).view);
        const [a] = attachments([body]);
        if (!view) throw new Refused(404, "no such view");
        if (a && hub.find(a.s)) view.attach(a);
        return { ok: true };
      }),
    );
    r.post(
      "/views/:view/detach",
      json((body, req) => {
        hub.view((req.params as { view: string }).view)?.detach(text(body.s, 100) ?? "");
        return { ok: true };
      }),
    );
  });
}

export default definePlugin({
  activate(ctx) {
    activateWith(ctx, () => loadPty(ctx.dir));
  },
  deactivate() {
    running?.dispose();
    running = undefined;
  },
});
