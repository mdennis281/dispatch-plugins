import type { Terminal } from "@xterm/xterm";

/**
 * Changes to a whole terminal, made in turn with its output. `write` only
 * queues, while `resize` and `reset` act at once: called directly they reach
 * the screen before output that was printed, and sent, ahead of them.
 */
type Screen = Pick<Terminal, "write" | "resize" | "reset" | "cols" | "rows">;

/** `done` is called only when the size did change. */
export function resizeInTurn(term: Screen, cols: number, rows: number, done: () => void): void {
  term.write("", () => {
    if (cols === term.cols && rows === term.rows) return;
    term.resize(cols, rows);
    done();
  });
}

/** An empty terminal of this size, for the snapshot that is written next. */
export function resetInTurn(term: Screen, cols: number, rows: number): void {
  // CAN ends a sequence that is half here. `reset` leaves it open, and it would swallow the start of the snapshot.
  term.write("\x18", () => {
    term.reset();
    term.resize(cols, rows);
  });
}
