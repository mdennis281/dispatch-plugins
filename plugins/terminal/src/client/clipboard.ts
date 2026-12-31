/** Resolves to whether it worked. Browsers give a page served over plain http no clipboard, hence the old way. */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const back = document.activeElement as HTMLElement | null;
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      /* not allowed either */
    }
    area.remove();
    back?.focus({ preventScroll: true });
    return ok;
  }
}

/** Undefined when the browser will not say: Ctrl+V still works there, because then it hands the text over itself. */
export async function readClipboard(): Promise<string | undefined> {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return undefined;
  }
}

/**
 * What may be pasted. An escape inside it could end the bracketed paste early,
 * and the rest would run as if typed: a page can put that on the clipboard
 * behind a harmless-looking command.
 */
export const safePaste = (text: string) => text.replaceAll("\x1b", "");
