/** The grid's keyboard map as a pure reducer; index.ts turns effects into actions. */

export interface Cursor {
  row: number;
  col: number;
}

export interface Dims {
  rows: number;
  cols: number;
  /** Row index of today, or null when today is not in the shown month. */
  todayRow: number | null;
}

export type Effect = "cycle" | "open" | "close" | "prev" | "next" | "today" | "view" | null;

const clamp = (n: number, max: number): number => Math.max(0, Math.min(Math.max(0, max - 1), n));

const MOVES: Record<string, [number, number]> = {
  j: [1, 0], ArrowDown: [1, 0],
  k: [-1, 0], ArrowUp: [-1, 0],
  l: [0, 1], ArrowRight: [0, 1],
  h: [0, -1], ArrowLeft: [0, -1],
};

const EFFECTS: Record<string, Effect> = {
  " ": "cycle", Enter: "open", Escape: "close", "[": "prev", "]": "next", v: "view",
};

export function reduceKey(key: string, at: Cursor, d: Dims): { cursor: Cursor; effect: Effect } | null {
  const fit = (c: Cursor): Cursor => ({ row: clamp(c.row, d.rows), col: clamp(c.col, d.cols) });
  const move = MOVES[key];
  if (move) return { cursor: fit({ row: at.row + move[0], col: at.col + move[1] }), effect: null };
  if (key === "t") return { cursor: fit(d.todayRow === null ? at : { ...at, row: d.todayRow }), effect: "today" };
  if (key in EFFECTS) return { cursor: fit(at), effect: EFFECTS[key] };
  return null;
}

/** The open/close shortcut (mod+shift+j). Logseq's binding doesn't fire while the plugin frame has focus. */
export function isToggleChord(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">): boolean {
  return (e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "j";
}
