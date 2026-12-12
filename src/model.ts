/**
 * The month model: one row per day, built from a handful of scalar Datalog queries (see docs/api-notes.md for why
 * tuples and not pulls, and why number/text values need a join).
 */
import type { Column, Discovery, Loaded } from "./discovery";
import { daysIn, journalDay, range, weekday, type JournalDay, type Month } from "./month";

export type Cell = boolean | null;

export interface DayRow {
  day: JournalDay;
  weekday: number;
  pageUuid: string | null;
  title: string;
  preview: string;
  cells: Record<string, Cell>;
  sleep: number | null;
  future: boolean;
  missing: boolean;
}

export interface Totals {
  /** Journal pages up to today. */
  logged: number;
  yes: Record<string, number>;
  sleepAvg: number | null;
}

export interface MonthModel {
  month: Month;
  columns: Column[];
  /** False when no property carries the sleep tag: the view asks for one instead of drawing an empty line. */
  sleepTracked: boolean;
  rows: DayRow[];
  totals: Totals;
}

export interface MonthData {
  pages: [JournalDay, string][];
  checks: [JournalDay, string, boolean][];
  sleep: [JournalDay, number][];
  titles: [JournalDay, string][];
  /** Top-level blocks: [day, :block/order, raw title]. */
  blocks: [JournalDay, string, string][];
  /** [uuid, title] of everything those blocks reference. */
  refs: [string, string][];
}

const PREVIEW_MAX = 280;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** One line of readable text from a raw block title: refs resolved, tags dropped, markdown marks removed. */
export function cleanText(raw: string, refs: Map<string, string>): string {
  return raw
    .replace(/(^|\s)#\[\[[^\]]*\]\]/g, "$1")
    .replace(new RegExp(`\\[\\[(${UUID})\\]\\]`, "g"), (_, u: string) => refs.get(u) ?? "…")
    .replace(new RegExp(`\\(\\((${UUID})\\)\\)`, "g"), (_, u: string) => refs.get(u) ?? "…")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(^|\s)#[^\s#]+/g, "$1")
    .replace(/\*\*|__|~~|==|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const cap = (s: string): string => (s.length > PREVIEW_MAX ? s.slice(0, PREVIEW_MAX) + "…" : s);

/**
 * The cleaning regexes are quadratic on a long line without closing brackets, so raw text is cut first: the preview
 * keeps PREVIEW_MAX characters, and markup removed by cleaning never needs more than a few times that.
 */
const RAW_MAX = PREVIEW_MAX * 4;
const clean = (raw: string, refs: Map<string, string>): string => cleanText(raw.slice(0, RAW_MAX), refs);

function titleAndPreview(titleProp: string | undefined, blocks: string[], refs: Map<string, string>) {
  const lines = blocks.flatMap((b) => b.split("\n")).map((l) => clean(l, refs)).filter(Boolean);
  if (titleProp) return { title: clean(titleProp, refs) || "Untitled", preview: cap(lines.join(" ")) };
  const [first, ...rest] = lines;
  return { title: first ?? "Untitled", preview: cap(rest.join(" ")) };
}

function group<K, V>(pairs: [K, V][]): Map<K, V[]> {
  const m = new Map<K, V[]>();
  for (const [k, v] of pairs) m.set(k, [...(m.get(k) ?? []), v]);
  return m;
}

export function buildMonth(month: Month, today: JournalDay, disc: Discovery, data: MonthData): MonthModel {
  const pages = new Map(data.pages);
  // Values from the graph are checked, not trusted: sleep hours go into HTML and SVG unescaped as numbers.
  const titles = new Map(data.titles.filter(([, t]) => typeof t === "string"));
  // ...and only hours a night can have: an extreme value once made the sleep line's tick loop run forever.
  const sleep = new Map(data.sleep.filter(([, h]) => typeof h === "number" && Number.isFinite(h) && h >= 0 && h <= 24));
  const refs = new Map(data.refs.filter(([, t]) => typeof t === "string"));
  const checks = new Map(data.checks.filter(([, , v]) => typeof v === "boolean").map(([d, ident, v]) => [`${d} ${ident}`, v]));
  const blocks = group(data.blocks.filter(([, , t]) => typeof t === "string").map(([d, o, t]): [JournalDay, [string, string]] => [d, [o, t]]));

  const rows: DayRow[] = [];
  for (let n = 1; n <= daysIn(month); n++) {
    const day = journalDay(month.year, month.month, n);
    const pageUuid = pages.get(day) ?? null;
    const ordered = (blocks.get(day) ?? []).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((b) => b[1]);
    const cells: Record<string, Cell> = {};
    for (const c of disc.columns) cells[c.ident] = checks.get(`${day} ${c.ident}`) ?? null;
    rows.push({
      day,
      weekday: weekday(day),
      pageUuid,
      ...(pageUuid ? titleAndPreview(titles.get(day), ordered, refs) : { title: "", preview: "" }),
      cells,
      sleep: sleep.get(day) ?? null,
      future: day > today,
      missing: !pageUuid && day <= today,
    });
  }

  return { month, columns: disc.columns, sleepTracked: disc.sleep !== null, rows, totals: totalsOf(rows, disc.columns.map((c) => c.ident)) };
}

/** Totals over journal pages up to today; recomputed after every optimistic write. */
export function totalsOf(rows: DayRow[], idents: string[]): Totals {
  const past = rows.filter((r) => r.pageUuid && !r.future);
  const yes: Record<string, number> = {};
  for (const ident of idents) yes[ident] = past.filter((r) => r.cells[ident] === true).length;
  const hours = past.map((r) => r.sleep).filter((h): h is number => h !== null);
  return { logged: past.length, yes, sleepAvg: hours.length ? hours.reduce((a, h) => a + h, 0) / hours.length : null };
}

/** One query per MonthData key; null where discovery found nothing to ask for. */
export function monthQueries(month: Month, disc: Discovery): Record<keyof MonthData, string | null> {
  const [from, to] = range(month);
  const days = `[?p :block/journal-day ?d] [(>= ?d ${from})] [(<= ?d ${to})]`;
  const idents = disc.columns.map((c) => c.ident).join(" ");
  return {
    pages: `[:find ?d ?u :where ${days} [?p :block/uuid ?u]]`,
    checks: idents ? `[:find ?d ?a ?v :where ${days} [?p ?a ?v] [(contains? #{${idents}} ?a)]]` : null,
    sleep: disc.sleep ? `[:find ?d ?n :where ${days} [?p ${disc.sleep} ?e] [?e :logseq.property/value ?n]]` : null,
    titles: disc.title ? `[:find ?d ?t :where ${days} [?p ${disc.title} ?e] [?e :block/title ?t]]` : null,
    blocks: `[:find ?d ?o ?t :where ${days} [?b :block/parent ?p] [?b :block/order ?o] [?b :block/title ?t]]`,
    refs: `[:find ?ru ?rt :where ${days} [?b :block/parent ?p] [?b :block/refs ?r] [?r :block/uuid ?ru] [?r :block/title ?rt]]`,
  };
}

const NO_DATA: MonthData = { pages: [], checks: [], sleep: [], titles: [], blocks: [], refs: [] };

/** A failed query keeps the previous model, so the grid never blanks on a transient error. */
export async function loadMonth(
  query: (q: string) => Promise<unknown[][]>,
  month: Month,
  today: JournalDay,
  disc: Discovery,
  previous: MonthModel | null,
): Promise<Loaded<MonthModel>> {
  const qs = monthQueries(month, disc);
  try {
    const keys = Object.keys(qs) as (keyof MonthData)[];
    const results = await Promise.all(keys.map((k) => (qs[k] ? query(qs[k]!) : Promise.resolve([]))));
    const data = { ...NO_DATA };
    keys.forEach((k, i) => ((data as Record<string, unknown>)[k] = results[i] ?? []));
    return { ok: true, value: buildMonth(month, today, disc, data) };
  } catch (e) {
    return {
      ok: false,
      value: previous ?? buildMonth(month, today, disc, NO_DATA),
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/**
 * Consecutive "yes" days counting back from today. Days without a journal page are skipped rather than breaking the
 * run (nothing was logged either way); today only counts once it is yes, since the day isn't over.
 */
export function streak(m: MonthModel, ident: string, today: JournalDay): number {
  let n = 0;
  for (let i = m.rows.length - 1; i >= 0; i--) {
    const r = m.rows[i];
    if (r.day > today || !r.pageUuid) continue;
    const yes = r.cells[ident] === true;
    if (r.day === today && !yes) continue;
    if (!yes) break;
    n++;
  }
  return n;
}
