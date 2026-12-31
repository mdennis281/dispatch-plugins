import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEnv, type MenuPart } from "./kit.js";

export interface MenuState {
  at: { x: number; y: number };
  /** Its right edge is at `x`, for a button at the end of a bar. */
  end?: boolean;
  parts: MenuPart[];
}

/** A menu at a point. On `document.body`, so that no scrolling or clipping parent can cut it off. */
export function Menu({ at, end, parts, onClose }: MenuState & { onClose(): void }) {
  const { MenuItem } = useEnv().ui;
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number }>();
  const close = useRef(onClose);
  close.current = onClose;
  const before = useRef(document.activeElement as HTMLElement | null);
  const rows = () => [...box.current!.querySelectorAll<HTMLElement>("button:not([disabled])")];

  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = box.current!;
    const left = end ? at.x - w : at.x;
    setPlace({
      left: Math.max(8, Math.min(left, innerWidth - w - 8)),
      top: Math.max(8, at.y + h + 8 > innerHeight ? Math.min(at.y - h, innerHeight - h - 8) : at.y),
    });
  }, [at.x, at.y, end]);

  // Once it has its place: until then it is hidden, and a hidden element cannot take the focus.
  const placed = !!place;
  useLayoutEffect(() => {
    if (placed) rows()[0]?.focus({ preventScroll: true });
  }, [placed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const all = rows();
      const at = all.indexOf(document.activeElement as HTMLElement);
      const go: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1 + all.length, Home: 0, End: all.length - 1 };
      if (e.key in go) all[go[e.key]! % all.length]?.focus();
      else if (e.key === "Escape" || e.key === "Tab") close.current();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Element)) close.current();
    };
    const away = () => close.current();
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("blur", away);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("blur", away);
      window.removeEventListener("resize", away);
      // Back to where the typing was, unless the choice moved it somewhere itself.
      if (document.activeElement === document.body) before.current?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div ref={box} className="dt dt-menu" role="menu" style={place ?? { left: 0, top: 0, visibility: "hidden" }}>
      {parts.map((p, i) =>
        p === "line" ? (
          <hr key={i} />
        ) : "heading" in p ? (
          <p key={i}>{p.heading}</p>
        ) : (
          <MenuItem
            key={i}
            icon={p.icon}
            hint={p.hint}
            active={p.active}
            disabled={p.disabled}
            dense={!matchMedia("(pointer: coarse)").matches}
            onClick={() => {
              if (!p.stay) onClose();
              p.run();
            }}
          >
            {p.label}
          </MenuItem>
        ),
      )}
    </div>,
    document.body,
  );
}
