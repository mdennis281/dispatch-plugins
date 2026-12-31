import xterm from "@xterm/xterm/css/xterm.css?inline";
import own from "./style.css?inline";

/** Dispatch imports one module and nothing beside it, so the styles travel in the script. */
export function addStyles(): void {
  const style = document.createElement("style");
  style.dataset.plugin = "terminal";
  style.textContent = `${xterm}\n${own}`;
  document.head.append(style);
}
