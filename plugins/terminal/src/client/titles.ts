import type { SessionInfo } from "../protocol.js";

/** A program's title, without what every shell puts round it. */
export function cleanTitle(title: string): string {
  const t = title
    .replace(/^(administrator|select):?\s+/i, "")
    .replace(/^MINGW(32|64):/, "")
    .trim();
  // Windows calls a new console by the path of what it runs.
  const exe = /^"?(?:[a-z]:)?[\\/].*[\\/]([^\\/]+?)\.exe"?$/i.exec(t);
  if (exe) return "";
  // A bare directory, which is what most prompts set: its last name is the part that tells tabs apart.
  const dir = /^(?:~|[a-z]:)?[\\/](?:[^\\/]+[\\/])*([^\\/]+)[\\/]?$/i.exec(t);
  return dir && !/\s-/.test(t) ? dir[1]! : t;
}

export function titleOf(s: SessionInfo): string {
  return s.name || cleanTitle(s.title) || s.shellLabel;
}
