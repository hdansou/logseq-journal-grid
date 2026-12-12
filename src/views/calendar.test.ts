import { describe, expect, it } from "vitest";
import type { Discovery } from "../discovery";
import { buildMonth, type MonthModel } from "../model";
import { renderCalendar, type CalendarUi } from "./calendar";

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
      [20261210, "u10"],
      [20261211, "u11"],
    ],
    checks: [
      [20261201, JOG, true],
      [20261201, SMK, true],
      [20261210, JOG, true],
      [20261210, SMK, false],
      [20261211, JOG, true],
    ],
    sleep: [[20261201, 7.5]],
    titles: [],
    blocks: [[20261201, "a0", "A soft <beginning>\nCoffee"]],
    refs: [],
  });
const TAGS = { habit: "habit", badHabit: "bad-habit", sleep: "sleep-hours", titleProp: "title" };
const ui = (o: Partial<CalendarUi> = {}): CalendarUi => ({ cursor: { row: 0, col: 0 }, today: 20261211, lens: "all", tags: TAGS, ...o });
const tile = (html: string, day: number) => html.split(`data-day="${day}" class="tile`)[1]?.split('<div data-day="')[0] ?? "";

describe("renderCalendar", () => {
  it("starts on Monday: Dec 2026 begins on a Tuesday, so one blank tile leads", () => {
    const html = renderCalendar(model(), ui());
    expect(html.split('class="tile blank"').length - 1).toBe(1 + 3); // 1 before Dec 1, 3 after Dec 31 (a Thursday)
    expect(html.indexOf('<span class="wd">Mon</span>')).toBeLessThan(html.indexOf('<span class="wd">Sun</span>'));
  });

  it("shows title, habit marks, and a sleep bar on a logged day", () => {
    const t = tile(renderCalendar(model(), ui()), 20261201);
    expect(t).toContain("A soft &lt;beginning&gt;");
    expect(t).toMatch(/class="mark good cursor"[^>]*data-action="cell" data-row="0" data-col="0"/);
    expect(t).toMatch(/class="mark bad"[^>]*data-col="1"/);
    expect(t).toContain('<span class="sbar"><span style="width:68%">'); // 7.5 / 11
    // Regression: the sleep bar was once class "bar", the header's class, and blew the header up (seen live).
    expect(renderCalendar(model(), ui())).not.toContain('class="bar"');
  });

  it("marks a missing day and a future day without marks", () => {
    const html = renderCalendar(model(), ui());
    expect(tile(html, 20261202)).toContain("No journal");
    expect(tile(html, 20261202)).not.toContain('class="mark');
    expect(tile(html, 20261220)).toContain("future");
    expect(tile(html, 20261220)).not.toContain('class="mark');
  });

  it("selects the cursor day and shows it in the side panel", () => {
    const html = renderCalendar(model(), ui({ cursor: { row: 0, col: 0 } }));
    expect(tile(html, 20261201)).toContain("selected");
    expect(html).toContain('<div class="when">Tuesday, December 1</div>');
    expect(html).toContain('data-action="open" data-day="20261201"');
  });

  it("colours the month by one habit through the lens", () => {
    const html = renderCalendar(model(), ui({ lens: SMK }));
    expect(tile(html, 20261201)).toContain("lens-bad");
    expect(tile(html, 20261210)).toContain("lens-no");
    expect(tile(html, 20261211)).toContain("lens-unset");
    expect(html).toContain('data-action="lens" data-ident=":user.property/smk" aria-pressed="true"');
  });

  it("lists counts and streaks per habit in the lens picker", () => {
    const html = renderCalendar(model(), ui());
    expect(html).toContain("3/3 · 3 streak"); // Jogging on 1, 10, 11
    expect(html).toContain("1 days");
    expect(html).toContain('data-action="lens" data-ident="all" aria-pressed="true"');
  });

  it("shows the setup card when no habit is tagged", () => {
    const m = buildMonth({ year: 2026, month: 12 }, 20261211, { ...DISC, columns: [] }, { pages: [], checks: [], sleep: [], titles: [], blocks: [], refs: [] });
    expect(renderCalendar(m, ui())).toContain('class="setup"');
  });
});
