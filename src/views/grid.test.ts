import { describe, expect, it } from "vitest";
import type { Discovery } from "../discovery";
import { buildMonth, type MonthModel } from "../model";
import { esc, monthTitle } from "./common";
import { OPEN_H, ROW_H, gridColumns, renderGrid, sleepGeometry, type GridUi } from "./grid";

const JOG = ":user.property/jog";
const SMK = ":user.property/smk";
const DISC: Discovery = {
  columns: [
    { ident: JOG, title: "Jogging", bad: false },
    { ident: SMK, title: "Smoking", bad: true },
  ],
  sleep: ":user.property/sleep",
  title: null,
  notices: [],
};
const model = (): MonthModel =>
  buildMonth({ year: 2026, month: 12 }, 20261211, DISC, {
    pages: [
      [20261201, "u1"],
      [20261203, "u3"],
      [20261211, "u11"],
    ],
    checks: [
      [20261201, JOG, true],
      [20261201, SMK, true],
      [20261203, JOG, false],
    ],
    sleep: [
      [20261201, 7],
      [20261203, 8],
      [20261211, 6],
    ],
    titles: [],
    blocks: [[20261201, "a0", "A soft <beginning>\nCoffee by the window"]],
    refs: [],
  });
const TAGS = { habit: "habit", badHabit: "bad-habit", sleep: "sleep-hours", titleProp: "title" };
const ui = (row: number, col = 0): GridUi => ({ cursor: { row, col }, notices: [], today: 20261211, tags: TAGS });
const NO_DATA = { pages: [], checks: [], sleep: [], titles: [], blocks: [], refs: [] };
/** The markup of row i: from its own div to the next row's. */
const rowHtml = (html: string, i: number) => html.split(`style="height:${ROW_H}px" data-row="${i}">`).slice(1).join("").split('<div class="row')[0];

describe("common", () => {
  it("escapes markup and quotes", () => expect(esc(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;"));
  it("titles the month like the prototype", () => expect(monthTitle({ year: 2026, month: 12 })).toBe("December ’26"));
});

describe("renderGrid", () => {
  it("opens the cursor row with its preview and an Open day button", () => {
    const html = renderGrid(model(), ui(0));
    expect(html).toContain(`style="height:${OPEN_H}px" data-row="0"`);
    expect(html).toContain("A soft &lt;beginning&gt;");
    expect(html).toContain("Coffee by the window");
    expect(html).toContain('data-action="open" data-day="20261201"');
  });

  it("does not open a row without a journal", () => {
    const html = renderGrid(model(), ui(1));
    expect(html).not.toContain("open-day");
    expect(rowHtml(html, 1)).toContain("No journal");
  });

  it("colours cells by state and polarity, and marks the cursor", () => {
    const html = renderGrid(model(), ui(0, 1));
    expect(html).toMatch(/class="cell good" data-action="cell" data-day="20261201" data-col="0"/);
    expect(html).toMatch(/class="cell bad cursor" data-action="cell" data-day="20261201" data-col="1"/);
    expect(html).toMatch(/class="cell no" data-action="cell" data-day="20261203" data-col="0"/);
    expect(html).toContain('aria-label="Smoking, Dec 1: yes"');
  });

  it("renders no cells on a missing day and disables them on future days", () => {
    const html = renderGrid(model(), ui(0));
    expect(rowHtml(html, 1)).not.toContain('class="cell');
    const future = rowHtml(html, 14);
    expect(future).not.toContain(`class="cell`); // no journal page yet on Dec 15 either
    const withPage = renderGrid({ ...model(), rows: model().rows.map((r, i) => (i === 14 ? { ...r, pageUuid: "u15" } : r)) }, ui(0));
    expect(rowHtml(withPage, 14).match(/disabled/g)).toHaveLength(2);
  });

  it("shows totals: yes over logged for good habits, days for bad", () => {
    const html = renderGrid(model(), ui(0));
    expect(html).toContain('<span class="total">1/3</span>');
    expect(html).toContain('<span class="total bad">1 days</span>');
    expect(html).toContain("avg 7.0h");
  });

  it("shows the sleep tip only on an open row with sleep", () => {
    expect(renderGrid(model(), ui(0))).toContain("<b>7h</b> of sleep");
    expect(renderGrid(model(), ui(1))).not.toContain("sleep-tip");
  });

  it("puts the sleep label on the side away from the dot", () => {
    const m = model();
    m.rows[0] = { ...m.rows[0], sleep: 10 }; // right half of the axis
    expect(renderGrid(m, ui(0))).toContain('class="sleep-tip left"');
    m.rows[0] = { ...m.rows[0], sleep: 5.5 }; // left half
    expect(renderGrid(m, ui(0))).toContain('class="sleep-tip right"');
  });
});

describe("empty and setup states", () => {
  const noHabits: Discovery = { columns: [], sleep: null, title: null, notices: [] };

  it("shows a setup card naming the configured tags when no habit is tagged", () => {
    const m = buildMonth({ year: 2026, month: 12 }, 20261211, noHabits, NO_DATA);
    const html = renderGrid(m, { ...ui(0), tags: { ...TAGS, habit: "daily<x>" } });
    expect(html).toContain('class="setup"');
    expect(html).toContain("#daily&lt;x&gt;");
    expect(html).toContain("#bad-habit");
    expect(html).toContain("#sleep-hours");
  });

  it("asks only for the sleep property when habits exist but sleep does not", () => {
    const m = buildMonth({ year: 2026, month: 12 }, 20261211, { ...DISC, sleep: null }, NO_DATA);
    const html = renderGrid(m, ui(0));
    expect(html).not.toContain('class="setup"');
    expect(html).toContain("Tag a number property #sleep-hours to draw the sleep line.");
  });

  it("says so when the month has no journal pages yet", () => {
    const html = renderGrid(buildMonth({ year: 2026, month: 12 }, 20261211, DISC, NO_DATA), ui(0));
    expect(html).toContain("No journal pages in December yet.");
  });

  it("says a future month has not started instead of listing empty days as missing", () => {
    const html = renderGrid(buildMonth({ year: 2027, month: 1 }, 20261211, DISC, NO_DATA), ui(0));
    expect(html).toContain("January hasn’t started yet.");
    expect(html).not.toContain("No journal pages in January");
  });

  it("shows no banner on a normal month", () => {
    expect(renderGrid(model(), ui(0))).not.toContain('class="banner"');
  });
});

describe("sleepGeometry bounds", () => {
  it("never draws more than a day's worth of hour ticks, whatever values reach it", () => {
    const rows = model().rows.map((r, i) => ({ ...r, sleep: i === 0 ? 1e6 : r.sleep }));
    expect(sleepGeometry(rows, null, 0).ticks.length).toBeLessThanOrEqual(25);
  });
});

describe("layout", () => {
  // Regression: rows once had no column template, so every cell stacked in the first column (seen in the live preview).
  it("sets one column template for heads, rows and totals", () => {
    const html = renderGrid(model(), ui(0));
    // The title column keeps 120px however narrow the frame: seen live at 392px, it shrank to nothing and rows overlapped.
    expect(html).toContain('<section class="grid" style="--cols: 64px minmax(120px, 1fr) repeat(2, 44px) 168px; --open-h: 168px"');
    expect(html).not.toMatch(/class="(heads|totals)" style=/);
  });

  // Regression: with no habits, repeat(0, 44px) voided the template and the rows collapsed (seen in the live preview).
  it("narrows every fixed column in compact mode (docked strip)", () => {
    const html = renderGrid(model(), { ...ui(0), compact: true });
    expect(html).toContain('<section class="grid compact" style="--cols: 48px minmax(120px, 1fr) repeat(2, 34px) 112px; --open-h: 168px"');
    expect(html).toContain('<svg class="sleep" width="112"');
    // every other hour labelled, and a short sleep label that fits the narrow column
    expect(html).toContain(">5h</span>");
    expect(html).not.toContain(">6h</span>");
    expect(html).toContain("<b>7h</b></div>");
  });

  it("gives CSS the open row's height, so its contents fit the row the sleep line was drawn for", () => {
    // Seen live in a 392px strip: the wrapped title and preview pushed Open day into the next row.
    expect(renderGrid(model(), ui(0))).toContain(`--open-h: ${OPEN_H}px`);
  });

  it("emits a valid template with zero habit columns", () => {
    expect(gridColumns(0)).toBe("--cols: 64px minmax(120px, 1fr) 168px");
  });
});

describe("sleepGeometry", () => {
  it("breaks the line at days without sleep", () => {
    const m = model();
    const g = sleepGeometry(m.rows, null, 0);
    // Values on days 1, 3 and 11: no two are adjacent, so there are dots but no segments.
    expect(g.segments).toEqual([]);
    expect(g.dots).toHaveLength(3);
  });

  it("joins adjacent days and accounts for the open row's height", () => {
    const m = model();
    m.rows[1] = { ...m.rows[1], sleep: 9 };
    const g = sleepGeometry(m.rows, 0, 0);
    expect(g.segments).toHaveLength(1);
    expect(g.dots[0].y).toBe(OPEN_H / 2);
    expect(g.dots[1].y).toBe(OPEN_H + ROW_H / 2);
    expect(g.height).toBe(OPEN_H + 30 * ROW_H);
  });

  it("widens the axis for values outside 5–11h", () => {
    const m = model();
    m.rows[0] = { ...m.rows[0], sleep: 3.5 };
    expect(sleepGeometry(m.rows, null, 0).ticks[0].label).toBe("3h");
  });
});
