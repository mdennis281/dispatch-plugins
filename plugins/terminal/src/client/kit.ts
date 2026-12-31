import { createContext, useContext, type ReactNode } from "react";
import type { ClientHostKit } from "@dispatch/plugin-sdk";
import type { Link } from "./link.js";
import type { Popouts } from "./popouts.js";
import type { TermView } from "./term-view.js";

/** The parts of Dispatch's kit drawn with here. The pop-out has no Dispatch in it and brings its own (window.tsx). */
export type Kit = Pick<ClientHostKit, "Button" | "IconButton" | "MenuItem" | "Dialog">;

export interface Env {
  ui: Kit;
  link: Link;
  /** Absent in the pop-out itself. */
  popouts?: Popouts;
  view(session: string): TermView;
  toast(message: string, kind?: "info" | "error"): void;
}

export const EnvContext = createContext<Env | null>(null);

export function useEnv(): Env {
  const env = useContext(EnvContext);
  if (!env) throw new Error("no terminal environment");
  return env;
}

export interface MenuEntry {
  label: string;
  icon?: ReactNode;
  hint?: string;
  active?: boolean;
  disabled?: boolean;
  /** Keep the menu open, for a choice you try several of. */
  stay?: boolean;
  run(): void;
}

export type MenuPart = MenuEntry | "line" | { heading: string };
