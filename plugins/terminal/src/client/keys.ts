export const isMac = /mac|iphone|ipad/i.test(navigator.platform);

export type Command =
  | "new" | "split-row" | "split-col" | "close" | "next-tab" | "prev-tab" | "next-pane" | "find"
  | "font-up" | "font-down" | "font-reset" | "clear" | { tab: number };

/**
 * The letter a key types, for the shortcuts that go by it: on Dvorak, C is where I is on QWERTY.
 * Where a key types no Latin letter (Cyrillic, Greek) it is the one printed beside it.
 */
export function letterOf({ key, code }: Pick<KeyboardEvent, "key" | "code">): string | undefined {
  if (/^[\p{ASCII}\p{Script=Latin}]$/u.test(key)) return key.toLowerCase();
  return /^Key([A-Z])$/.exec(code)?.[1]!.toLowerCase();
}

/** What the keys mean here, before the shell gets them. Undefined: the shell's. */
export function commandFor(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">, mac: boolean): Command | undefined {
  const mod = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (mod && !e.altKey) {
    const letter = letterOf(e);
    if (letter === "f" && (mac || e.shiftKey)) return "find";
    if (mac && letter === "k" && !e.shiftKey) return "clear";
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
