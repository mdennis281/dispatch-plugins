/**
 * The end of what a session printed, by offset, so that a view that lost its
 * connection for a moment is sent only what it missed.
 *
 * Whole chunks are kept and dropped. An offset handed out is therefore always
 * a chunk's edge, and a slice can never start inside a surrogate pair.
 */
export class OutputLog {
  private chunks: string[] = [];
  /** Offset of the first character still here. */
  start = 0;
  /** Offset after the last one: how much was ever printed. */
  end = 0;

  constructor(private readonly max: number) {}

  push(data: string): void {
    this.chunks.push(data);
    this.end += data.length;
    // Never the newest, however big: a view that is up to date must be able to go on.
    let drop = 0;
    let start = this.start;
    while (drop < this.chunks.length - 1 && this.end - start > this.max) start += this.chunks[drop++]!.length;
    if (drop) this.chunks = this.chunks.slice(drop);
    this.start = start;
  }

  /** Everything after `from`, or undefined when that is no longer all here (or never was). */
  since(from: number): string | undefined {
    if (from < this.start || from > this.end) return undefined;
    let at = this.end;
    let i = this.chunks.length;
    while (i > 0 && at > from) at -= this.chunks[--i]!.length;
    return this.chunks.slice(i).join("").slice(from - at);
  }
}
