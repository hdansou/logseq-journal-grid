import { describe, expect, it } from "vitest";
import { isToggleChord, reduceKey, type Dims } from "./keys";

const D: Dims = { rows: 31, cols: 5, todayRow: 10 };
const at = (row: number, col: number) => ({ row, col });

describe("reduceKey", () => {
  it("moves with j/k/h/l and the arrow keys, clamped to the grid", () => {
    expect(reduceKey("j", at(0, 0), D)).toEqual({ cursor: at(1, 0), effect: null });
    expect(reduceKey("ArrowDown", at(30, 0), D)).toEqual({ cursor: at(30, 0), effect: null });
    expect(reduceKey("k", at(0, 0), D)?.cursor).toEqual(at(0, 0));
    expect(reduceKey("l", at(0, 4), D)?.cursor).toEqual(at(0, 4));
    expect(reduceKey("ArrowLeft", at(0, 2), D)?.cursor).toEqual(at(0, 1));
  });

  it("t jumps to today's row when today is in the month, and always asks for today's month", () => {
    expect(reduceKey("t", at(0, 2), D)).toEqual({ cursor: at(10, 2), effect: "today" });
    expect(reduceKey("t", at(3, 2), { ...D, todayRow: null })).toEqual({ cursor: at(3, 2), effect: "today" });
  });

  it("maps the action keys to effects without moving", () => {
    expect(reduceKey(" ", at(2, 1), D)).toEqual({ cursor: at(2, 1), effect: "cycle" });
    expect(reduceKey("Enter", at(2, 1), D)?.effect).toBe("open");
    expect(reduceKey("Escape", at(2, 1), D)?.effect).toBe("close");
    expect(reduceKey("[", at(2, 1), D)?.effect).toBe("prev");
    expect(reduceKey("]", at(2, 1), D)?.effect).toBe("next");
    expect(reduceKey("v", at(2, 1), D)?.effect).toBe("view");
  });

  it("keeps the cursor valid when there are no habit columns", () => {
    expect(reduceKey("l", at(0, 0), { ...D, cols: 0 })?.cursor).toEqual(at(0, 0));
  });

  it("re-clamps a cursor carried over from a longer month", () => {
    expect(reduceKey("j", at(30, 0), { ...D, rows: 28 })?.cursor).toEqual(at(27, 0));
  });

  it("ignores other keys so typing elsewhere is not swallowed", () => {
    expect(reduceKey("x", at(0, 0), D)).toBeNull();
  });
});

describe("isToggleChord", () => {
  // Logseq's own shortcut never fires while the plugin frame has focus, so the frame handles the chord itself.
  it("matches mod+shift+j with either cmd or ctrl, in either letter case", () => {
    expect(isToggleChord({ key: "J", metaKey: true, ctrlKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isToggleChord({ key: "j", metaKey: false, ctrlKey: true, shiftKey: true, altKey: false })).toBe(true);
  });

  it("ignores the same key without the full chord", () => {
    expect(isToggleChord({ key: "j", metaKey: false, ctrlKey: false, shiftKey: false, altKey: false })).toBe(false);
    expect(isToggleChord({ key: "J", metaKey: true, ctrlKey: false, shiftKey: false, altKey: false })).toBe(false);
    expect(isToggleChord({ key: "J", metaKey: true, ctrlKey: false, shiftKey: true, altKey: true })).toBe(false);
  });
});
