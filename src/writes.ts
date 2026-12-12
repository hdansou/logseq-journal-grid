/** Cycling a habit cell: optimistic update, one write, rollback of that cell alone on failure. */
import { dayOf, monthOf, type JournalDay } from "./month";
import { totalsOf, type Cell, type MonthModel } from "./model";

export interface Editor {
  upsertBlockProperty(uuid: string, key: string, value: unknown): Promise<unknown>;
  removeBlockProperty(uuid: string, key: string): Promise<unknown>;
}

export interface WriteCtx {
  get(): MonthModel;
  set(m: MonthModel): void;
  editor: Editor;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const dayLabel = (d: JournalDay): string => `${MONTHS[monthOf(d).month - 1]} ${dayOf(d)}`;

export const nextCell = (c: Cell): Cell => (c === null ? true : c === true ? false : null);

const word = (c: Cell): string => (c === null ? "unset" : c ? "yes" : "no");

function withCell(m: MonthModel, day: JournalDay, ident: string, value: Cell): MonthModel {
  const rows = m.rows.map((r) => (r.day === day ? { ...r, cells: { ...r.cells, [ident]: value } } : r));
  return { ...m, rows, totals: totalsOf(rows, m.columns.map((c) => c.ident)) };
}

export async function cycleCell(ctx: WriteCtx, day: JournalDay, ident: string): Promise<{ ok: boolean; notice: string }> {
  const model = ctx.get();
  const row = model.rows.find((r) => r.day === day);
  const title = model.columns.find((c) => c.ident === ident)?.title ?? ident;
  if (!row || row.future) return { ok: false, notice: "Future days can’t be logged yet" };
  if (!row.pageUuid) return { ok: false, notice: `No journal for ${dayLabel(day)}` };

  const before = row.cells[ident] ?? null;
  const after = nextCell(before);
  ctx.set(withCell(model, day, ident, after));
  try {
    if (after === null) await ctx.editor.removeBlockProperty(row.pageUuid, ident);
    else await ctx.editor.upsertBlockProperty(row.pageUuid, ident, after);
    return { ok: true, notice: `${title}, ${dayLabel(day)}: ${word(after)}` };
  } catch (e) {
    // Roll back against the *current* model: other cells may have changed while the write was in flight.
    ctx.set(withCell(ctx.get(), day, ident, before));
    return { ok: false, notice: `Couldn’t save ${title} for ${dayLabel(day)}: ${e instanceof Error ? e.message : String(e)}` };
  }
}
