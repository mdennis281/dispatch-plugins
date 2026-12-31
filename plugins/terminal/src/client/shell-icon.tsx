import type { ShellInfo } from "../protocol.js";

const LOOK: Record<ShellInfo["kind"], [glyph: string, color: string]> = {
  powershell: [">_", "var(--p-cat-1)"],
  cmd: ["C:", "var(--p-cat-6)"],
  bash: ["$_", "var(--p-cat-7)"],
  zsh: ["%_", "var(--p-cat-2)"],
  fish: ["><", "var(--p-cat-3)"],
  linux: ["~$", "var(--p-cat-5)"],
  other: ["#_", "var(--p-text-muted)"],
};

export function ShellIcon({ kind, big }: { kind: ShellInfo["kind"]; big?: boolean }) {
  const [glyph, color] = LOOK[kind] ?? LOOK.other;
  return (
    <span className="dt-shell" data-big={big} style={{ color }} aria-hidden>
      {glyph}
    </span>
  );
}
