import type { Pty, PtyModule } from "../src/server/native.js";
import type { Session, SessionEvents } from "../src/server/session.js";

/** A PTY nobody is behind: the test prints for it, and reads what was typed. */
export class FakePty implements Pty {
  pid = 1;
  typed: string[] = [];
  sizes: Array<[number, number]> = [];
  paused = false;
  killed = false;
  private data: Array<(d: string) => void> = [];
  private exits: Array<(e: { exitCode: number; signal?: number }) => void> = [];
  private errors: Array<(err: Error) => void> = [];
  onData(fn: (d: string) => void) {
    this.data.push(fn);
    return { dispose() {} };
  }
  onExit(fn: (e: { exitCode: number; signal?: number }) => void) {
    this.exits.push(fn);
    return { dispose() {} };
  }
  on(_event: "error", fn: (err: Error) => void) {
    this.errors.push(fn);
  }
  fail(code: string) {
    for (const fn of this.errors) fn(Object.assign(new Error(`read ${code}`), { code }));
  }
  print(d: string) {
    for (const fn of this.data) fn(d);
  }
  exit(exitCode: number, signal?: number) {
    for (const fn of this.exits) fn({ exitCode, signal });
  }
  write(d: string) {
    this.typed.push(d);
  }
  resize(cols: number, rows: number) {
    this.sizes.push([cols, rows]);
  }
  clear() {}
  pause() {
    this.paused = true;
  }
  resume() {
    this.paused = false;
  }
  kill() {
    this.killed = true;
  }
}

export function fakeModule(): PtyModule & { made: FakePty[]; last(): FakePty } {
  const made: FakePty[] = [];
  return {
    made,
    last: () => made.at(-1)!,
    spawn: () => {
      const p = new FakePty();
      made.push(p);
      return p;
    },
  };
}

export function events(): SessionEvents & { gones: Session[]; infos: number; bells: number; copies: string[] } {
  return {
    gones: [],
    infos: 0,
    bells: 0,
    copies: [],
    output() {},
    resized() {},
    info() {
      this.infos++;
    },
    bell() {
      this.bells++;
    },
    copy(_s, base64) {
      this.copies.push(base64);
    },
    gone(s) {
      this.gones.push(s);
    },
  };
}

export async function until(what: string, ok: () => boolean, ms = 20_000): Promise<void> {
  const deadline = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
