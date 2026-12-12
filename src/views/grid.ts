/**
 * Variant B: one row per day, the cursor's row expanded with its preview, habit cells as buttons, and a sleep line drawn
 * as one SVG over the right-hand column. Pure: model + UI state in, HTML string out; index.ts delegates the events.
 */
import type { Tags } from "../discovery";
import type { MonthModel, DayRow } from "../model";
import { dayOf } from "../month";
import { dayLabel } from "../writes";
import { esc, monthName, monthTitle } from "./common";

export const ROW_H = 40;
export const OPEN_H = 168;
/** Fixed column widths: wide for full screen, compact for the docked strip. */
export const SIZES = {
  wide: { date: 64, habit: 44, sleep: 168 },
  compact: { date: 48, habit: 34, sleep: 112 },
} as const;
type Size = (typeof SIZES)[keyof typeof SIZES];
const DOW = ["S", "M", "T", "W", "T", "F", "S"];
const DOW_LONG = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export interface GridUi {
  cursor: { row: number; col: number };
  notices: string[];
  today: number;
  /** Tag names from settings, quoted back in the setup card. */
  tags: Tags;
  /** Narrow frame (the docked strip): smaller fixed columns. */
  compact?: boolean;
}

/** A row opens when the cursor is on it and there is a journal to read. */
export const isOpen = (r: DayRow, i: number, ui: GridUi): boolean => i === ui.cursor.row && !!r.pageUuid;

export interface SleepGeometry {
  height: number;
  ticks: { label: string; x: number }[];
  segments: string[];
  dots: { x: number; y: number; current: boolean }[];
  grid: { x: number; y: number }[];
}

/** Line breaks at days without a value, so a missing night never looks like a straight trend. */
export function sleepGeometry(rows: DayRow[], openRow: number | null, cursorRow: number, width: number = SIZES.wide.sleep): SleepGeometry {
  const values = rows.map((r) => r.sleep).filter((h): h is number => h !== null);
  // Bounded to a day's hours whatever reaches it (the model also drops values outside 0–24).
  const lo = Math.max(0, Math.min(5, ...values.map(Math.floor)));
  const hi = Math.min(24, Math.max(11, ...values.map(Math.ceil)));
  const x = (h: number) => +(14 + ((h - lo) / (hi - lo)) * (width - 28)).toFixed(1);
  const ticks: SleepGeometry["ticks"] = [];
  for (let h = lo; h <= hi; h++) ticks.push({ label: `${h}h`, x: x(h) });

  let top = 0;
  const mids = rows.map((_, i) => {
    const h = i === openRow ? OPEN_H : ROW_H;
    const mid = top + h / 2;
    top += h;
    return mid;
  });

  const segments: string[] = [];
  const dots: SleepGeometry["dots"] = [];
  let run: string[] = [];
  rows.forEach((r, i) => {
    if (r.sleep === null) {
      if (run.length > 1) segments.push(run.join(" "));
      run = [];
      return;
    }
    run.push(`${x(r.sleep)},${mids[i]}`);
    dots.push({ x: x(r.sleep), y: mids[i], current: i === cursorRow });
  });
  if (run.length > 1) segments.push(run.join(" "));
  const grid = mids.flatMap((y, i) => (i === openRow ? [] : ticks.map((t) => ({ x: t.x, y }))));
  return { height: top, ticks, segments, dots, grid };
}

const cellWord = (v: boolean | null) => (v === null ? "unset" : v ? "yes" : "no");

function cells(m: MonthModel, r: DayRow, i: number, ui: GridUi): string {
  if (!r.pageUuid) return m.columns.map(() => "<span></span>").join("");
  return m.columns
    .map((c, j) => {
      const v = r.cells[c.ident] ?? null;
      const state = v === null ? "unset" : v ? (c.bad ? "bad" : "good") : "no";
      const cur = i === ui.cursor.row && j === ui.cursor.col ? " cursor" : "";
      return `<button class="cell ${state}${cur}" data-action="cell" data-day="${r.day}" data-col="${j}" data-row="${i}"
        ${r.future ? "disabled" : ""} aria-label="${esc(`${c.title}, ${dayLabel(r.day)}: ${cellWord(v)}`)}"><span></span></button>`;
    })
    .join("");
}

function row(m: MonthModel, r: DayRow, i: number, ui: GridUi): string {
  const cls = ["row", r.future && "future", r.missing && "missing", r.day === ui.today && "today", isOpen(r, i, ui) && "open"]
    .filter(Boolean)
    .join(" ");
  const sep = r.weekday === 1 ? " week" : "";
  if (isOpen(r, i, ui)) {
    return `<div class="${cls}${sep}" style="height:${OPEN_H}px" data-row="${i}">
      <div class="date"><span class="dow">${DOW_LONG[r.weekday]}</span><span class="num">${dayOf(r.day)}</span></div>
      <div class="body">
        <div class="title">${esc(r.title)}</div>
        <p class="preview">${esc(r.preview)}</p>
        <button class="open-day" data-action="open" data-day="${r.day}">→ Open day</button>
      </div>
      ${cells(m, r, i, ui)}<span></span>
    </div>`;
  }
  const title = r.pageUuid
    ? `<button class="title-btn" data-action="select" data-row="${i}">${esc(r.title)}</button>`
    : r.missing
      ? `<span class="no-journal">No journal</span>`
      : "<span></span>";
  return `<div class="${cls}${sep}" style="height:${ROW_H}px" data-row="${i}">
    <span class="short"><span class="dow">${DOW[r.weekday]}</span>${String(dayOf(r.day)).padStart(2, "0")}</span>
    ${title}${cells(m, r, i, ui)}<span></span>
  </div>`;
}

function sleepSvg(g: SleepGeometry, width: number): string {
  return `<svg class="sleep" width="${width}" height="${g.height}" aria-hidden="true">
    ${g.grid.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="1.1" class="tick"></circle>`).join("")}
    ${g.segments.map((s) => `<polyline points="${s}"></polyline>`).join("")}
    ${g.dots.map((d) => `<circle cx="${d.x}" cy="${d.y}" r="${d.current ? 4.5 : 2.5}" class="dot"></circle>`).join("")}
  </svg>`;
}

function sleepTip(m: MonthModel, ui: GridUi, g: SleepGeometry, width: number): string {
  const i = ui.cursor.row;
  const r = m.rows[i];
  if (!r || !isOpen(r, i, ui) || r.sleep === null) return "";
  const dot = g.dots.find((d) => d.current);
  if (!dot) return "";
  // Put the label on the far side of the dot so it never covers it; the narrow column only has room for the hours.
  const tipW = ui.compact ? 30 : 72;
  const leftSide = dot.x > width / 2;
  const right = leftSide ? width - dot.x + 10 : width - dot.x - 10 - tipW;
  const text = ui.compact ? `<b>${r.sleep}h</b>` : `<b>${r.sleep}h</b> of sleep`;
  return `<div class="sleep-tip ${leftSide ? "left" : "right"}" style="top:${dot.y - 10}px;right:${right}px;width:${tipW}px">${text}</div>`;
}

/** One column template for header, rows and totals, set once on the section as --cols. */
/** The title column never shrinks below this; a narrower frame scrolls sideways instead of overlapping rows. */
const TITLE_MIN = 120;

export function gridColumns(n: number, size: Size = SIZES.wide): string {
  // repeat(0, …) is invalid CSS and voids the whole template, so leave the habit tracks out when there are none.
  return `--cols: ${size.date}px minmax(${TITLE_MIN}px, 1fr)${n > 0 ? ` repeat(${n}, ${size.habit}px)` : ""} ${size.sleep}px`;
}

/** First run: nothing is tagged yet, so explain the one-time setup with the user's own tag names. */
export function setupCard(t: Tags): string {
  return `<div class="setup">
    <h2>Set up your habits</h2>
    <ol>
      <li>Create a <b>checkbox</b> property for each habit (for example Jogging), and tag it <code>#${esc(t.habit)}</code>.</li>
      <li>Tag habits you want to avoid with <code>#${esc(t.badHabit)}</code> too; they show in red when done.</li>
      <li>Create a <b>number</b> property for hours slept and tag it <code>#${esc(t.sleep)}</code>.</li>
    </ol>
    <p>Columns appear as soon as a property is tagged. The tag names can be changed in the plugin settings.</p>
  </div>`;
}

function banners(m: MonthModel, ui: GridUi): string {
  const lines: string[] = [];
  if (m.rows.every((r) => r.future)) lines.push(`${monthName(m.month)} hasn’t started yet.`);
  else if (!m.rows.some((r) => r.pageUuid)) lines.push(`No journal pages in ${monthName(m.month)} yet.`);
  if (m.columns.length && !m.sleepTracked) lines.push(`Tag a number property #${esc(ui.tags.sleep)} to draw the sleep line.`);
  return lines.map((l) => `<p class="banner">${l}</p>`).join("");
}

export function renderGrid(m: MonthModel, ui: GridUi): string {
  const openRow = m.rows.findIndex((r, i) => isOpen(r, i, ui));
  const size = ui.compact ? SIZES.compact : SIZES.wide;
  const g = sleepGeometry(m.rows, openRow < 0 ? null : openRow, ui.cursor.row, size.sleep);
  const cols = gridColumns(m.columns.length, size);
  const heads = m.columns.map((c) => `<span class="habit-head${c.bad ? " bad" : ""}"><span>${esc(c.title)}</span></span>`).join("");
  // Compact: label every other hour so the labels don't run together; the grid dots stay hourly.
  const ticks = g.ticks
    .filter((_, i) => !ui.compact || i % 2 === 0)
    .map((t) => `<span style="left:${t.x - 8}px">${t.label}</span>`)
    .join("");
  const totals = m.columns
    .map((c) => {
      const y = m.totals.yes[c.ident] ?? 0;
      return `<span class="total${c.bad ? " bad" : ""}">${c.bad ? `${y} days` : `${y}/${m.totals.logged}`}</span>`;
    })
    .join("");
  const avg = m.totals.sleepAvg === null ? "" : `avg ${m.totals.sleepAvg.toFixed(1)}h`;
  return `<section class="grid${ui.compact ? " compact" : ""}" style="${cols}; --open-h: ${OPEN_H}px" aria-label="${esc(monthTitle(m.month))} journal grid">
    ${m.columns.length ? "" : setupCard(ui.tags)}${banners(m, ui)}
    <div class="heads">
      <span></span><span class="label">Days</span>${heads}
      <span class="sleep-head"><b>Sleep</b>${ticks}</span>
    </div>
    <div class="rows">
      ${m.rows.map((r, i) => row(m, r, i, ui)).join("")}
      ${sleepSvg(g, size.sleep)}${sleepTip(m, ui, g, size.sleep)}
    </div>
    <div class="totals">
      <span></span><span class="label">So far</span>${totals}<span class="avg">${avg}</span>
    </div>
  </section>`;
}
