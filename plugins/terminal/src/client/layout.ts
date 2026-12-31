/**
 * Which terminals are on which tab, and how a tab is split. Pure, and kept per
 * project in this browser: a phone and a desktop want different layouts of the
 * same sessions.
 */
export type Dir = "row" | "col";
export type Node = { s: string } | { dir: Dir; ratio: number; a: Node; b: Node };

export interface Tab {
  id: string;
  root: Node;
  /** The terminal in it that has the focus. */
  active: string;
}

export interface Layout {
  tabs: Tab[];
  active: string;
}

export const EMPTY: Layout = { tabs: [], active: "" };

export function leaves(node: Node): string[] {
  return "s" in node ? [node.s] : [...leaves(node.a), ...leaves(node.b)];
}

export const tabOf = (l: Layout, s: string): Tab | undefined => l.tabs.find((t) => leaves(t.root).includes(s));
export const activeTab = (l: Layout): Tab | undefined => l.tabs.find((t) => t.id === l.active);

function without(node: Node, s: string): Node | undefined {
  if ("s" in node) return node.s === s ? undefined : node;
  const a = without(node.a, s);
  const b = without(node.b, s);
  return a && b ? { ...node, a, b } : (a ?? b);
}

export function remove(l: Layout, s: string): Layout {
  const at = l.tabs.findIndex((t) => leaves(t.root).includes(s));
  const tab = l.tabs[at];
  if (!tab) return l;
  const root = without(tab.root, s);
  if (root) {
    const order = leaves(tab.root);
    // The neighbour takes the focus, as closing a tab does.
    const near = order[order.indexOf(s) + 1] ?? order[order.indexOf(s) - 1]!;
    const next = { ...tab, root, active: tab.active === s ? near : tab.active };
    return { ...l, tabs: l.tabs.map((t) => (t === tab ? next : t)) };
  }
  const tabs = l.tabs.filter((t) => t !== tab);
  return { tabs, active: l.active === tab.id ? ((tabs[at] ?? tabs[at - 1])?.id ?? "") : l.active };
}

/** A tab of its own, at the end. Its id is the session's: unique, and the same after a reload. */
export function add(l: Layout, s: string, show = true): Layout {
  if (tabOf(l, s)) return show ? focus(l, s) : l;
  const tab: Tab = { id: s, root: { s }, active: s };
  // The id may still be taken by a tab this session was split out of, and by more than one.
  while (l.tabs.some((t) => t.id === tab.id)) tab.id += "+";
  return { tabs: [...l.tabs, tab], active: show || !l.active ? tab.id : l.active };
}

export function focus(l: Layout, s: string): Layout {
  const tab = tabOf(l, s);
  if (!tab) return l;
  return { tabs: l.tabs.map((t) => (t === tab ? { ...t, active: s } : t)), active: tab.id };
}

/** Put `s` beside `target`, taking half its room. */
export function split(l: Layout, target: string, s: string, dir: Dir): Layout {
  if (target === s || !tabOf(l, target)) return add(l, s);
  const base = remove(l, s);
  const put = (n: Node): Node => {
    if ("s" in n) return n.s === target ? { dir, ratio: 0.5, a: n, b: { s } } : n;
    return { ...n, a: put(n.a), b: put(n.b) };
  };
  const tab = tabOf(base, target)!;
  return {
    tabs: base.tabs.map((t) => (t === tab ? { ...t, root: put(t.root), active: s } : t)),
    active: tab.id,
  };
}

/** `path` is the way down from the root: "ab" is b of a. */
export function setRatio(l: Layout, tabId: string, path: string, ratio: number): Layout {
  const r = Math.min(0.9, Math.max(0.1, ratio));
  const at = (n: Node, p: string): Node => {
    if ("s" in n) return n;
    if (!p) return { ...n, ratio: r };
    return p[0] === "a" ? { ...n, a: at(n.a, p.slice(1)) } : { ...n, b: at(n.b, p.slice(1)) };
  };
  return { ...l, tabs: l.tabs.map((t) => (t.id === tabId ? { ...t, root: at(t.root, path) } : t)) };
}

export function moveTab(l: Layout, id: string, to: number): Layout {
  const tab = l.tabs.find((t) => t.id === id);
  if (!tab) return l;
  const tabs = l.tabs.filter((t) => t !== tab);
  tabs.splice(to, 0, tab);
  return { ...l, tabs };
}

export function stepTab(l: Layout, by: number): Layout {
  const at = l.tabs.findIndex((t) => t.id === l.active);
  const next = l.tabs[(at + by + l.tabs.length) % l.tabs.length];
  return next ? { ...l, active: next.id } : l;
}

/** The next terminal of the same tab, round and round. */
export function stepPane(l: Layout, by: number): Layout {
  const tab = activeTab(l);
  if (!tab) return l;
  const order = leaves(tab.root);
  return focus(l, order[(order.indexOf(tab.active) + by + order.length) % order.length]!);
}

/** Drop the terminals that are gone, and give the ones nobody has placed a tab. */
export function reconcile(l: Layout, sessions: string[]): Layout {
  let next = l;
  for (const s of l.tabs.flatMap((t) => leaves(t.root))) if (!sessions.includes(s)) next = remove(next, s);
  for (const s of sessions) if (!tabOf(next, s)) next = add(next, s, false);
  if (next.tabs.length && !activeTab(next)) next = { ...next, active: next.tabs[0]!.id };
  return next;
}

/** What was stored, or nothing: a layout from another version is not worth guessing at. */
export function parse(json: string | null): Layout {
  try {
    const l = JSON.parse(json ?? "") as Layout;
    const node = (n: Node): boolean =>
      "s" in n ? typeof n.s === "string" : (n.dir === "row" || n.dir === "col") && typeof n.ratio === "number" && node(n.a) && node(n.b);
    const seen = new Set<string>();
    for (const t of l.tabs) {
      if (typeof t.id !== "string" || !node(t.root)) return EMPTY;
      for (const s of leaves(t.root)) {
        if (seen.has(s)) return EMPTY;
        seen.add(s);
      }
    }
    return typeof l.active === "string" ? l : EMPTY;
  } catch {
    return EMPTY;
  }
}
