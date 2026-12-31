import { Settings2 } from "lucide-react";
import type { ClientHostKit } from "@dispatch/plugin-sdk";
import type { Prefs } from "../protocol.js";
import type { Link } from "./link.js";
import { schemeFor, SCHEMES } from "./schemes.js";
import { useStore } from "./store.js";

/** The settings people change while looking at a terminal. The rest (font, scrollback, a shell of your own) are in Settings → Plugins. */
export function SettingsDialog({ ui, link, onClose }: { ui: ClientHostKit; link: Link; onClose(): void }) {
  const { Dialog, Field, Select, Toggle, Button } = ui;
  const { prefs, host } = useStore(link.state, (s) => s);
  const set = (patch: Partial<Prefs>) => link.setPrefs(patch);
  const scheme = schemeFor(prefs.scheme);
  return (
    <Dialog
      open
      onClose={onClose}
      title="Terminal settings"
      icon={<Settings2 className="size-4" />}
      description="For every terminal, on every device."
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="dt dt-settings">
        <div className="dt-sample" style={{ background: scheme.background, color: scheme.foreground, fontSize: prefs.fontSize }} aria-hidden>
          <span style={{ color: scheme.green }}>~/code</span> <span style={{ color: scheme.magenta }}>main</span>{" "}
          <span style={{ color: scheme.cursor }}>❯</span> git status
          <br />
          <span style={{ color: scheme.red }}>modified</span> <span style={{ color: scheme.blue }}>src/</span>
          <span style={{ color: scheme.yellow }}>app.ts</span> <span style={{ color: scheme.cyan }}>+12</span>
        </div>
        <Field label="Colours">
          <Select options={SCHEMES.map((s) => ({ value: s.id, label: s.label }))} value={prefs.scheme} onChange={(scheme) => set({ scheme })} />
        </Field>
        <Field label="Default shell">
          <Select
            options={host.shells.map((s) => ({ value: s.id, label: s.label }))}
            value={host.defaultShell}
            onChange={(defaultShell) => set({ defaultShell })}
          />
        </Field>
        <Field label="Font size">
          <Select
            options={[...new Set([10, 11, 12, 13, 14, 15, 16, 18, 20, 24, prefs.fontSize])]
              .sort((a, b) => a - b)
              .map((n) => ({ value: String(n), label: `${n} px` }))}
            value={String(prefs.fontSize)}
            onChange={(n) => set({ fontSize: Number(n) })}
          />
        </Field>
        <Field label="Cursor">
          <Select
            options={[
              { value: "bar", label: "Bar" },
              { value: "block", label: "Block" },
              { value: "underline", label: "Underline" },
            ]}
            value={prefs.cursorStyle}
            onChange={(v) => set({ cursorStyle: v as Prefs["cursorStyle"] })}
          />
        </Field>
        <Field label="Right click">
          <Select
            options={[
              { value: "menu", label: "Opens a menu" },
              { value: "paste", label: "Copies or pastes" },
            ]}
            value={prefs.rightClick}
            onChange={(v) => set({ rightClick: v as Prefs["rightClick"] })}
          />
        </Field>
        <div className="dt-toggles">
          <Toggle label="Blink the cursor" checked={prefs.cursorBlink} onChange={(cursorBlink) => set({ cursorBlink })} />
          <Toggle label="Copy on select" checked={prefs.copyOnSelect} onChange={(copyOnSelect) => set({ copyOnSelect })} />
          <Toggle label="Ask before pasting several lines" checked={prefs.confirmPaste} onChange={(confirmPaste) => set({ confirmPaste })} />
        </div>
      </div>
    </Dialog>
  );
}
