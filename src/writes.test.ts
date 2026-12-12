import { describe, expect, it, vi } from "vitest";
import type { Discovery } from "./discovery";
import { buildMonth, type MonthModel } from "./model";
import { cycleCell, dayLabel, nextCell, type Editor } from "./writes";

const JOG = ":user.property/jog";
const DISC: Discovery = { columns: [{ ident: JOG, title: "Jogging", bad: false }], sleep: null, title: null, notices: [] };
const DEC = { year: 2026, month: 12 };
const base = (): MonthModel =>
  buildMonth(DEC, 20261211, DISC, {
    pages: [[20261201, "u1"]],
    checks: [],
    sleep: [],
    titles: [],
    blocks: [],
    refs: [],
  });

function harness(editor: Editor) {
  let model = base();
  const seen: MonthModel[] = [];
  const ctx = { get: () => model, set: (m: MonthModel) => { model = m; seen.push(m); }, editor };
  return { ctx, seen, model: () => model };
}

const okEditor = (): Editor => ({ upsertBlockProperty: vi.fn(async () => null), removeBlockProperty: vi.fn(async () => undefined) });

describe("nextCell", () => {
  it("cycles unset → yes → no → unset", () => {
    expect(nextCell(null)).toBe(true);
    expect(nextCell(true)).toBe(false);
    expect(nextCell(false)).toBeNull();
  });
});

describe("dayLabel", () => {
  it("is short month + day", () => expect(dayLabel(20261209)).toBe("Dec 9"));
});

describe("cycleCell", () => {
  it("applies optimistically, writes true, and updates totals", async () => {
    const ed = okEditor();
    const h = harness(ed);
    const p = cycleCell(h.ctx, 20261201, JOG);
    expect(h.model().rows[0].cells[JOG]).toBe(true); // before the write resolves
    expect(await p).toEqual({ ok: true, notice: "Jogging, Dec 1: yes" });
    expect(ed.upsertBlockProperty).toHaveBeenCalledWith("u1", JOG, true);
    expect(h.model().totals.yes[JOG]).toBe(1);
  });

  it("writes an explicit false for no, and removes the property for unset", async () => {
    const ed = okEditor();
    const h = harness(ed);
    await cycleCell(h.ctx, 20261201, JOG);
    await cycleCell(h.ctx, 20261201, JOG);
    expect(ed.upsertBlockProperty).toHaveBeenLastCalledWith("u1", JOG, false);
    await cycleCell(h.ctx, 20261201, JOG);
    expect(ed.removeBlockProperty).toHaveBeenCalledWith("u1", JOG);
    expect(h.model().rows[0].cells[JOG]).toBeNull();
  });

  it("rolls back only that cell when the write fails", async () => {
    const ed: Editor = { upsertBlockProperty: vi.fn(async () => { throw new Error("nope"); }), removeBlockProperty: vi.fn() };
    const h = harness(ed);
    const r = await cycleCell(h.ctx, 20261201, JOG);
    expect(r).toEqual({ ok: false, notice: "Couldn’t save Jogging for Dec 1: nope" });
    expect(h.model().rows[0].cells[JOG]).toBeNull();
    expect(h.model().totals.yes[JOG]).toBe(0);
  });

  it("refuses future and missing days without writing", async () => {
    const ed = okEditor();
    const h = harness(ed);
    expect(await cycleCell(h.ctx, 20261215, JOG)).toEqual({ ok: false, notice: "Future days can’t be logged yet" });
    expect(await cycleCell(h.ctx, 20261202, JOG)).toEqual({ ok: false, notice: "No journal for Dec 2" });
    expect(ed.upsertBlockProperty).not.toHaveBeenCalled();
    expect(h.seen).toHaveLength(0);
  });
});
