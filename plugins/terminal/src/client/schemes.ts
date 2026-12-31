/** Colours. "dispatch" is the app's own palette, light or dark; the rest are fixed. */
import type { ITheme } from "@xterm/xterm";
import type { Colors } from "../protocol.js";

export interface Scheme extends ITheme {
  background: string;
  foreground: string;
  cursor: string;
}

type Sixteen = [string, string, string, string, string, string, string, string];
const NAMES = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"] as const;

function make(background: string, foreground: string, cursor: string, selection: string, normal: Sixteen, bright: Sixteen): Scheme {
  const theme: Record<string, string> = {
    background,
    foreground,
    cursor,
    cursorAccent: background,
    selectionBackground: selection,
  };
  NAMES.forEach((n, i) => {
    theme[n] = normal[i]!;
    theme[`bright${n[0]!.toUpperCase()}${n.slice(1)}`] = bright[i]!;
  });
  return theme as unknown as Scheme;
}

const DARK: [Sixteen, Sixteen] = [
  ["#1b2027", "#ec5f6a", "#5fc46b", "#e5a33c", "#6aa9f7", "#b394f8", "#56c2d6", "#c4cad2"],
  ["#5c6573", "#f4818a", "#82d98c", "#f5bb63", "#8fc1fb", "#cbb5fd", "#82d9e8", "#f2f4f7"],
];
const LIGHT: [Sixteen, Sixteen] = [
  ["#24292f", "#c0303d", "#1a7f37", "#8f5a00", "#0a5fc2", "#7a3fcf", "#0c7285", "#5b6470"],
  ["#57606a", "#a40e26", "#116329", "#6f4400", "#0550ae", "#6229b8", "#075b6b", "#24292f"],
];

export const FIXED: Record<string, { label: string; scheme: Scheme }> = {
  "tokyo-night": {
    label: "Tokyo Night",
    scheme: make("#1a1b26", "#c0caf5", "#c0caf5", "#33467c99",
      ["#15161e", "#f7768e", "#9ece6a", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff", "#a9b1d6"],
      ["#565f89", "#ff899d", "#b9f27c", "#ffc777", "#8db0ff", "#c7a9ff", "#a4daff", "#c0caf5"]),
  },
  catppuccin: {
    label: "Catppuccin Mocha",
    scheme: make("#1e1e2e", "#cdd6f4", "#f5e0dc", "#585b7099",
      ["#45475a", "#f38ba8", "#a6e3a1", "#f9e2af", "#89b4fa", "#f5c2e7", "#94e2d5", "#bac2de"],
      ["#6c7086", "#f7a5bc", "#b8ecb4", "#fbeac3", "#a5c5fb", "#f8d4ee", "#aeeae0", "#e4e9fb"]),
  },
  dracula: {
    label: "Dracula",
    scheme: make("#282a36", "#f8f8f2", "#f8f8f2", "#44475acc",
      ["#21222c", "#ff5555", "#50fa7b", "#f1fa8c", "#bd93f9", "#ff79c6", "#8be9fd", "#f8f8f2"],
      ["#6272a4", "#ff6e6e", "#69ff94", "#ffffa5", "#d6acff", "#ff92df", "#a4ffff", "#ffffff"]),
  },
  nord: {
    label: "Nord",
    scheme: make("#2e3440", "#d8dee9", "#d8dee9", "#434c5ecc",
      ["#3b4252", "#bf616a", "#a3be8c", "#ebcb8b", "#81a1c1", "#b48ead", "#88c0d0", "#e5e9f0"],
      ["#616e88", "#d0737c", "#b1cd9a", "#f0d49d", "#92b1d0", "#c39dbc", "#8fbcbb", "#eceff4"]),
  },
  gruvbox: {
    label: "Gruvbox",
    scheme: make("#282828", "#ebdbb2", "#ebdbb2", "#504945cc",
      ["#1d2021", "#cc241d", "#98971a", "#d79921", "#458588", "#b16286", "#689d6a", "#a89984"],
      ["#928374", "#fb4934", "#b8bb26", "#fabd2f", "#83a598", "#d3869b", "#8ec07c", "#ebdbb2"]),
  },
  "solarized-light": {
    label: "Solarized Light",
    scheme: make("#fdf6e3", "#586e75", "#586e75", "#d9d2bdcc",
      ["#073642", "#dc322f", "#859900", "#b58900", "#268bd2", "#d33682", "#2aa198", "#657b83"],
      ["#586e75", "#cb4b16", "#6f8000", "#957000", "#1f74b0", "#6c71c4", "#1f867e", "#073642"]),
  },
};

export const SCHEMES = [{ id: "dispatch", label: "Match Dispatch" }, ...Object.entries(FIXED).map(([id, { label }]) => ({ id, label }))];

/** The app's variables this plugin draws with. The pop-out has no app around it, so it is handed these. */
export const PALETTE = [
  "app", "surface", "panel", "elevated", "overlay", "inset", "line", "line-strong", "line-soft",
  "text-primary", "text-secondary", "text-muted", "text-faint",
  "accent", "accent-hi", "accent-ghost", "accent-line", "accent-fg",
  "danger", "danger-ghost", "danger-line", "warn", "warn-ghost", "success", "hover", "active", "selected",
  "cat-1", "cat-2", "cat-3", "cat-5", "cat-6", "cat-7",
] as const;

export const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--p-${name}`).trim();

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return Number.isNaN(n) || hex.length !== 7 ? 0 : (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export function schemeFor(id: string, read: (name: string) => string = cssVar): Scheme {
  const fixed = FIXED[id];
  if (fixed) return fixed.scheme;
  const background = read("inset") || "#0a0c0f";
  const accent = read("accent") || "#e5a33c";
  const [normal, bright] = isLight(background) ? LIGHT : DARK;
  return make(background, read("text-primary") || "#e6e8eb", accent, isLight(background) ? "#0a5fc233" : "#6aa9f74d", normal, bright);
}

export const isLight = (background: string) => luminance(background) > 0.5;

/** What a program that asks is told. */
export const colorsOf = (s: Scheme): Colors => ({ fg: s.foreground, bg: s.background, cursor: s.cursor });
