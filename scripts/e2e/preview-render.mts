// Phase 2 + 3 of the preview: given discovered props, print the month payload; given month rows, write the HTML.
import { readFileSync, writeFileSync } from "node:fs";
import { discover, type PropRow } from "../../src/discovery";
import { buildMonth, monthQueries, type MonthData } from "../../src/model";
import { todayDay } from "../../src/month";
import { tagsFrom } from "../../src/settings";
import { renderCalendar } from "../../src/views/calendar";
import { renderGrid } from "../../src/views/grid";
import { renderShell } from "../../src/views/shell";

const [mode, input, output, cursorRow] = process.argv.slice(2);
const phase1 = JSON.parse(readFileSync(input, "utf8"));
const tags = tagsFrom({ habitTag: process.env.HABIT_TAG, badHabitTag: process.env.BAD_HABIT_TAG });
const disc = discover(phase1.props as PropRow[], tags);
const month = phase1.month;

if (mode === "queries") {
  const qs = monthQueries(month, disc);
  const body = Object.entries(qs)
    .map(([k, v]) => `out[${JSON.stringify(k)}] = ${v ? `await logseq.api.datascript_query(${JSON.stringify(v)})` : "[]"};`)
    .join(" ");
  console.log(`void (window.__jgMonth = (async function () { var out = {}; ${body} return out; })())`);
} else {
  const data = JSON.parse(readFileSync(output, "utf8")) as MonthData;
  const model = buildMonth(month, todayDay(), disc, data);
  const row = Number(cursorRow ?? 6);
  const ui = { cursor: { row, col: 0 }, notices: disc.notices, today: todayDay(), tags, compact: process.env.COMPACT === "1" };
  const css = readFileSync(new URL("../../src/styles.css", import.meta.url), "utf8");
  const theme = process.env.THEME === "dark" ? ' data-theme="dark"' : "";
  const view = process.env.VIEW === "calendar" ? "calendar" : "grid";
  const lens = process.env.LENS ? (model.columns.find((c) => c.title === process.env.LENS)?.ident ?? "all") : "all";
  const body = view === "calendar" ? renderCalendar(model, { cursor: ui.cursor, today: ui.today, lens, tags }) : renderGrid(model, ui);
  const html = `<!doctype html><html${theme}><head><meta charset="utf-8"><style>${css}</style></head><body><div id="app">${renderShell(
    { month, notices: ui.notices, error: null, docked: process.env.DOCKED !== "0", view },
    body,
  )}</div></body></html>`;
  writeFileSync(process.env.OUT ?? "preview.html", html);
  console.log(JSON.stringify({ columns: model.columns.map((c) => c.title + (c.bad ? " (bad)" : "")), sleep: disc.sleep, notices: disc.notices, totals: model.totals }));
}
