/**
 * Variant C: the month as a Monday-first calendar. Each tile shows the day's title, its habit marks (the same buttons
 * as the grid's cells) and a sleep bar; a lens colours every tile by one habit, and a side panel shows the selected day.
 */
import type { Tags } from "../discovery";
import { streak, type DayRow, type MonthModel } from "../model";
import { dayOf } from "../month";
import { dayLabel } from "../writes";
import { esc, monthName, monthTitle } from "./common";
import { setupCard } from "./grid";

export interface CalendarUi {
  cursor: { row: number; col: number };
  today: number;
  /** "all", or the ident of the habit that colours the month. */
  lens: string;
  tags: Tags;
}

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SLEEP_MAX = 11;
const word = (v: boolean | null) => (v === null ? "unset" : v ? "yes" : "no");

function lensClass(m: MonthModel, r: DayRow, lens: string): string {
  const c = m.columns.find((x) => x.ident === lens);
  if (!c || !r.pageUuid || r.future) return "";
  const v = r.cells[c.ident] ?? null;
  return v === null ? " lens-unset" : v ? (c.bad ? " lens-bad" : " lens-good") : " lens-no";
}

function tile(m: MonthModel, r: DayRow, i: number, ui: CalendarUi): string {
  const cls = ["tile", r.future && "future", r.missing && "missing", r.day === ui.today && "today", i === ui.cursor.row && "selected"]
    .filter(Boolean)
    .join(" ");
  const head = `<button class="daynum" data-action="select" data-row="${i}" aria-label="Select ${esc(dayLabel(r.day))}">
      <b>${dayOf(r.day)}</b>${r.day === ui.today ? "<span>Today</span>" : ""}</button>`;
  if (!r.pageUuid) {
    return `<div data-day="${r.day}" class="${cls}">${head}${r.missing ? '<span class="none">No journal</span>' : ""}</div>`;
  }
  const marks = m.columns
    .map((c, j) => {
      const v = r.cells[c.ident] ?? null;
      const state = v === null ? "unset" : v ? (c.bad ? "bad" : "good") : "no";
      const cur = i === ui.cursor.row && j === ui.cursor.col ? " cursor" : "";
      return `<button class="mark ${state}${cur}" aria-label="${esc(`${c.title}, ${dayLabel(r.day)}: ${word(v)}`)}"
        ${r.future ? "disabled" : ""} data-action="cell" data-row="${i}" data-col="${j}"></button>`;
    })
    .join("");
  const pct = r.sleep === null ? 0 : Math.round((Math.min(r.sleep, SLEEP_MAX) / SLEEP_MAX) * 100);
  const sleep = r.sleep === null ? "" : `<span class="sbar"><span style="width:${pct}%"></span></span><span class="hrs">${r.sleep}h</span>`;
  return `<div data-day="${r.day}" class="${cls}${lensClass(m, r, ui.lens)}">${head}
    <span class="t">${esc(r.title)}</span>
    <span class="marks">${marks}</span>
    <span class="sleep-row">${sleep}</span>
  </div>`;
}

function lenses(m: MonthModel, ui: CalendarUi): string {
  const items = [{ ident: "all", title: "All habits", stat: `${m.totals.logged} days logged`, bad: false }].concat(
    m.columns.map((c) => {
      const y = m.totals.yes[c.ident] ?? 0;
      const s = streak(m, c.ident, ui.today);
      return { ident: c.ident, title: c.title, bad: c.bad, stat: c.bad ? `${y} days` : `${y}/${m.totals.logged}${s > 1 ? ` · ${s} streak` : ""}` };
    }),
  );
  return items
    .map(
      (l) => `<button class="lens${l.bad ? " bad" : ""}" data-action="lens" data-ident="${esc(l.ident)}" aria-pressed="${ui.lens === l.ident}">
        <span>${esc(l.title)}</span><span class="stat">${l.stat}</span></button>`,
    )
    .join("");
}

function detail(m: MonthModel, ui: CalendarUi): string {
  const r = m.rows[ui.cursor.row];
  if (!r) return "";
  const when = `${LONG[r.weekday]}, ${monthName(m.month)} ${dayOf(r.day)}`;
  const title = r.pageUuid ? esc(r.title) : r.future ? "Not yet" : "No journal this day";
  return `<div class="detail">
    <div class="when">${when}</div>
    <div class="dtitle">${title}</div>
    ${r.preview ? `<p>${esc(r.preview)}</p>` : ""}
    ${r.pageUuid ? `<button class="open-day" data-action="open" data-day="${r.day}">→ Open day</button>` : ""}
  </div>`;
}

export function renderCalendar(m: MonthModel, ui: CalendarUi): string {
  const lead = (m.rows[0].weekday + 6) % 7; // Monday-first
  const blanks = (n: number) => '<div class="tile blank"></div>'.repeat(n);
  const tiles = m.rows.map((r, i) => tile(m, r, i, ui)).join("");
  const trail = (7 - ((lead + m.rows.length) % 7)) % 7;
  return `<section class="calendar" aria-label="${esc(monthTitle(m.month))} calendar">
    ${m.columns.length ? "" : setupCard(ui.tags)}
    <div class="cal-wrap">
      <div class="cal">
        ${WD.map((w) => `<span class="wd">${w}</span>`).join("")}
        ${blanks(lead)}${tiles}${blanks(trail)}
      </div>
      <aside class="side">
        <div class="side-h">Colour the month by</div>
        <div class="lenses">${lenses(m, ui)}</div>
        ${detail(m, ui)}
      </aside>
    </div>
  </section>`;
}
