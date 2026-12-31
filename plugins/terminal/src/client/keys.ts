export const isMac = /mac|iphone|ipad/i.test(navigator.platform);

export type Command =
  | "new" | "split-row" | "split-col" | "close" | "next-tab" | "prev-tab" | "next-pane" | "find"
  | "font-up" | "font-down" | "font-reset" | "clear" | { tab: number };

/** What the keys mean here, before the shell gets them. Undefined: the shell's. */
export function commandFor(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">, mac: boolean): Command | undefined {
  const mod = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (mod && !e.altKey) {
    if (e.code === "KeyF" && (mac || e.shiftKey)) return "find";
    if (mac && e.code === "KeyK" && !e.shiftKey) return "clear";
    // Ctrl+Shift+- is a key of its own in Emacs (undo), so only the plain one is taken.
    if (e.key === "=" || e.key === "+") return "font-up";
    if (e.key === "-") return "font-down";
    if (e.key === "0") return "font-reset";
  }
  // By `code`: with Alt held a Mac types å for A, and Shift moves the brackets.
  if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) return { tab: Number(digit[1]) - 1 };
    const keys: Record<string, Command> = {
      KeyN: "new", KeyD: "split-row", KeyS: "split-col", KeyW: "close", KeyK: "clear",
      BracketRight: "next-tab", BracketLeft: "prev-tab", KeyO: "next-pane",
    };
    return keys[e.code];
  }
  return undefined;
}

/** How each is written in a menu. */
export const keyLabel = (win: string, mac: string) => (isMac ? mac : win);
