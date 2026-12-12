import "@logseq/libs";
import "./styles.css";
import { DISCOVERY_QUERY, loadDiscovery, type Discovery, type PropRow } from "./discovery";
import { isToggleChord, reduceKey, type Cursor, type Effect } from "./keys";
import { loadMonth, type MonthModel } from "./model";
import { monthOf, nextMonth, prevMonth, todayDay, type Month } from "./month";
import { isDocked, place, release, toggleDocked } from "./host";
import { liveReloader } from "./live";
import { watchTheme } from "./theme";
import { SETTINGS, tagsFrom, viewFrom } from "./settings";
import { renderCalendar } from "./views/calendar";
import { renderGrid } from "./views/grid";
import { renderShell, type View } from "./views/shell";
import { cycleCell } from "./writes";

interface State {
  month: Month;
  disc: Discovery | null;
  model: MonthModel | null;
  cursor: Cursor;
  notices: string[];
  error: string | null;
  view: View;
  /** Calendar lens: "all" or the ident of the habit that colours the month. */
  lens: string;
}

const state: State = {
  month: monthOf(todayDay()),
  disc: null,
  model: null,
  cursor: { row: 0, col: 0 },
  notices: [],
  error: null,
  view: "grid",
  lens: "all",
};
const app = () => document.getElementById("app") as HTMLElement;
/** The docked strip (40vw) is narrow on most screens; below this the grid uses its compact columns. */
const COMPACT_BELOW_PX = 760;
const query = <T>(q: string) => logseq.DB.datascriptQuery<T>(q).then((r) => r ?? ([] as unknown as T));

const todayRow = (): number | null => {
  const t = todayDay();
  const m = monthOf(t);
  return m.year === state.month.year && m.month === state.month.month ? (t % 100) - 1 : null;
};

async function reload(): Promise<void> {
  const d = await loadDiscovery(() => query<PropRow[]>(DISCOVERY_QUERY), tagsFrom(logseq.settings), state.disc);
  state.disc = d.value;
  const m = await loadMonth((q) => query<unknown[][]>(q), state.month, todayDay(), d.value, state.model);
  state.model = m.value;
  state.error = !d.ok ? d.error : !m.ok ? m.error : null;
  render();
}

/** Cell writes in flight: a live reload waits for them so it can't read the old value back over the optimistic one. */
let writing = 0;
const live = liveReloader(reload, { delay: 500, busy: () => writing > 0, active: () => logseq.isMainUIVisible });

function render(): void {
  if (!state.model) return;
  const scroller = app().querySelector<HTMLElement>(".scroller");
  const top = scroller?.scrollTop ?? 0;
  const notices = [...(state.disc?.notices ?? []), ...state.notices];
  const tags = tagsFrom(logseq.settings);
  if (state.lens !== "all" && !state.model.columns.some((c) => c.ident === state.lens)) state.lens = "all";
  const body =
    state.view === "calendar"
      ? renderCalendar(state.model, { cursor: state.cursor, today: todayDay(), lens: state.lens, tags })
      : renderGrid(state.model, { cursor: state.cursor, notices, today: todayDay(), tags, compact: window.innerWidth < COMPACT_BELOW_PX });
  app().innerHTML = renderShell({ month: state.month, notices, error: state.error, docked: isDocked(), view: state.view }, body);
  const next = app().querySelector<HTMLElement>(".scroller");
  if (next) next.scrollTop = top;
}

/** After a keyboard move: keep focus on the cursor so space/enter act where the ring is, and keep it in view. */
function focusCursor(): void {
  const row = state.cursor.row;
  const el =
    app().querySelector<HTMLElement>(".cell.cursor, .mark.cursor") ??
    app().querySelector<HTMLElement>(`.row[data-row="${row}"] button, .daynum[data-row="${row}"]`);
  el?.focus({ preventScroll: true });
  (el?.closest(".row, .tile") ?? el)?.scrollIntoView({ block: "nearest" });
}

function setView(v: View): void {
  state.view = v;
  logseq.updateSettings({ view: v }); // remembered for the next open
  render();
  focusCursor();
}

function say(notice: string): void {
  state.notices = [notice];
  render();
}

async function cycle(row: number, col: number): Promise<void> {
  const m = state.model;
  const r = m?.rows[row];
  const c = m?.columns[col];
  if (!m || !r || !c) return;
  state.cursor = { row, col };
  writing++;
  const res = await cycleCell(
    {
      get: () => state.model!,
      set: (next) => {
        state.model = next;
        render();
      },
      editor: logseq.Editor,
    },
    r.day,
    c.ident,
  ).finally(() => writing--);
  say(res.notice);
  focusCursor();
}

async function openDay(day: number): Promise<void> {
  const uuid = state.model?.rows.find((r) => r.day === day)?.pageUuid;
  if (!uuid) return;
  const page = await logseq.Editor.getPage(uuid);
  if (!page) return;
  logseq.App.pushState("page", { name: String(page.name ?? page.originalName ?? "") });
  if (!isDocked()) close(); // full screen covers the page it just opened; the docked strip stays beside it
}

async function goMonth(m: Month): Promise<void> {
  state.month = m;
  state.notices = [];
  await reload();
  state.cursor = { ...state.cursor, row: todayRow() ?? 0 };
  render();
  focusCursor();
}

async function effect(e: Effect): Promise<void> {
  if (e === "cycle") return cycle(state.cursor.row, state.cursor.col);
  if (e === "open") return openDay(state.model?.rows[state.cursor.row]?.day ?? 0);
  if (e === "close") return close();
  if (e === "prev") return goMonth(prevMonth(state.month));
  if (e === "next") return goMonth(nextMonth(state.month));
  if (e === "today" && todayRow() === null) return goMonth(monthOf(todayDay()));
  if (e === "view") return setView(state.view === "grid" ? "calendar" : "grid");
}

function onKey(e: KeyboardEvent): void {
  if (isToggleChord(e)) {
    e.preventDefault();
    return close();
  }
  if (!state.model || e.metaKey || e.ctrlKey || e.altKey) return;
  const r = reduceKey(e.key, state.cursor, { rows: state.model.rows.length, cols: state.model.columns.length, todayRow: todayRow() });
  if (!r) return;
  e.preventDefault();
  const moved = r.cursor.row !== state.cursor.row || r.cursor.col !== state.cursor.col;
  state.cursor = r.cursor;
  if (moved) {
    render();
    focusCursor();
  }
  void effect(r.effect);
}

function onClick(e: MouseEvent): void {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!el) return;
  const { action, row, col, day } = el.dataset;
  if (action === "cell") void cycle(Number(row), Number(col));
  else if (action === "select") {
    state.cursor = { ...state.cursor, row: Number(row) };
    render();
    focusCursor();
  } else if (action === "open") void openDay(Number(day));
  else if (action === "view") setView(el.dataset.view === "calendar" ? "calendar" : "grid");
  else if (action === "lens") {
    state.lens = el.dataset.ident ?? "all";
    render();
  } else if (action === "dock") {
    toggleDocked();
    render();
  } else if (action === "prev" || action === "next" || action === "today" || action === "close") void effect(action);
}

async function open(): Promise<void> {
  state.view = viewFrom(logseq.settings);
  place();
  logseq.showMainUI({ autoFocus: true });
  live.stop(); // this reload covers anything that changed while hidden
  await reload();
  const t = todayRow();
  if (t !== null) state.cursor = { ...state.cursor, row: t };
  render();
  focusCursor();
}

/** Toolbar button and command palette: one shortcut opens and closes. */
const toggle = (): Promise<void> | void => (logseq.isMainUIVisible ? close() : open());

function close(): void {
  release();
  logseq.hideMainUI({ restoreEditingCursor: true });
}

async function main(): Promise<void> {
  logseq.useSettingsSchema(SETTINGS);
  // Disabled, reloaded or updated while docked: give up the host observers and resize listener with the frame.
  logseq.beforeunload(async () => release());
  await watchTheme(
    {
      later: (fn, ms) => void setTimeout(fn, ms),
      resolveThemeCssPropsVals: (names) => logseq.UI.resolveThemeCssPropsVals(names),
      getUserConfigs: () => logseq.App.getUserConfigs(),
      onThemeModeChanged: (cb) => void logseq.App.onThemeModeChanged(cb),
      onThemeChanged: (cb) => void logseq.App.onThemeChanged(cb),
    },
    document.documentElement,
  );
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", () => render());
  app().addEventListener("click", onClick);
  logseq.onSettingsChanged(() => live.poke());
  // Every transaction, including tagging a property, which adds a column without any settings change.
  logseq.DB.onChanged(() => live.poke());
  logseq.provideModel({ toggleJournalGrid: toggle });
  logseq.App.registerUIItem("toolbar", {
    key: "journal-grid-btn",
    template: `<a class="button journal-grid-btn" data-on-click="toggleJournalGrid" title="Journal Grid"><span style="font-size:16px">▦</span></a>`,
  });
  logseq.App.registerCommandPalette(
    { key: "journal-grid-open", label: "Journal Grid: Open", keybinding: { mode: "global", binding: "mod+shift+j" } },
    async () => toggle(),
  );
}

logseq.ready(main).catch(console.error);
