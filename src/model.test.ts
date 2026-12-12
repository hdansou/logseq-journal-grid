import { describe, expect, it } from "vitest";
import type { Discovery } from "./discovery";
import { buildMonth, cleanText, loadMonth, monthQueries, streak, type MonthData } from "./model";

const DEC = { year: 2026, month: 12 };
const TODAY = 20261211;
const JOG = ":user.property/jog";
const SMK = ":user.property/smk";
const DISC: Discovery = {
  columns: [
    { ident: JOG, title: "Jogging", bad: false },
    { ident: SMK, title: "Smoking", bad: true },
  ],
  sleep: ":user.property/sleep",
  title: ":user.property/title",
  notices: [],
};
const EMPTY: MonthData = { pages: [], checks: [], sleep: [], titles: [], blocks: [], refs: [] };
const U1 = "00000001-2026-1201-0000-000000000000";

describe("cleanText", () => {
  const refs = new Map([
    ["74624edd-7449-4779-8ca8-f45d64898a03", "steadiness"],
    ["a7e3409f-aedf-4f48-aead-593041e1c937", "mood"],
  ]);
  it("resolves page refs to their titles and drops tags", () => {
    expect(cleanText("Wanting [[74624edd-7449-4779-8ca8-f45d64898a03]] #[[a7e3409f-aedf-4f48-aead-593041e1c937]] today", refs)).toBe(
      "Wanting steadiness today",
    );
  });
  it("drops plain #tags, keeps link text, strips emphasis and code marks", () => {
    expect(cleanText("**Big** day with `code` and [docs](https://x.y) #work", new Map())).toBe("Big day with code and docs");
  });
  it("keeps an unknown ref readable instead of showing a uuid", () => {
    expect(cleanText("See [[00000000-0000-0000-0000-000000000000]]", new Map())).toBe("See …");
  });
  it("leaves hashes inside words alone", () => {
    expect(cleanText("issue C#7 fixed", new Map())).toBe("issue C#7 fixed");
  });
});

describe("buildMonth rows", () => {
  it("has a row for every day, flagging missing and future days", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...EMPTY, pages: [[20261201, U1]] });
    expect(m.rows).toHaveLength(31);
    expect(m.rows[0]).toMatchObject({ day: 20261201, pageUuid: U1, missing: false, future: false, weekday: 2 });
    expect(m.rows[1]).toMatchObject({ day: 20261202, pageUuid: null, missing: true, future: false });
    expect(m.rows[11]).toMatchObject({ day: 20261212, missing: false, future: true });
  });

  it("reads tri-state cells: absent = null", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...EMPTY, pages: [[20261201, U1]], checks: [[20261201, JOG, false]] });
    expect(m.rows[0].cells).toEqual({ [JOG]: false, [SMK]: null });
  });

  it("titles from the first top-level block, preview from the rest", () => {
    const m = buildMonth(DEC, TODAY, DISC, {
      ...EMPTY,
      pages: [[20261201, U1]],
      blocks: [
        [20261201, "a1", "Second block."],
        [20261201, "a0", "Wanting steadiness\nNoticed how easily small things move my mood."],
      ],
    });
    expect(m.rows[0].title).toBe("Wanting steadiness");
    expect(m.rows[0].preview).toBe("Noticed how easily small things move my mood. Second block.");
  });

  it("lets the title property win and keeps the whole first block as preview", () => {
    const m = buildMonth(DEC, TODAY, DISC, {
      ...EMPTY,
      pages: [[20261201, U1]],
      titles: [[20261201, "A soft beginning"]],
      blocks: [[20261201, "a0", "Coffee by the window"]],
    });
    expect(m.rows[0]).toMatchObject({ title: "A soft beginning", preview: "Coffee by the window" });
  });

  it("calls an empty journal Untitled", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...EMPTY, pages: [[20261201, U1]] });
    expect(m.rows[0]).toMatchObject({ title: "Untitled", preview: "" });
  });

  it("caps the preview", () => {
    const long = "x".repeat(400);
    const m = buildMonth(DEC, TODAY, DISC, { ...EMPTY, pages: [[20261201, U1]], blocks: [[20261201, "a0", "T\n" + long]] });
    expect(m.rows[0].preview.length).toBe(281);
    expect(m.rows[0].preview.endsWith("…")).toBe(true);
  });

  it("reads sleep hours", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...EMPTY, pages: [[20261201, U1]], sleep: [[20261201, 7.5]] });
    expect(m.rows[0].sleep).toBe(7.5);
    expect(m.rows[1].sleep).toBeNull();
  });

  it("has no today in a past or future month", () => {
    expect(buildMonth({ year: 2026, month: 11 }, TODAY, DISC, EMPTY).rows.every((r) => !r.future)).toBe(true);
    expect(buildMonth({ year: 2027, month: 1 }, TODAY, DISC, EMPTY).rows.every((r) => r.future)).toBe(true);
  });
});

describe("buildMonth totals", () => {
  it("counts yes over logged days up to today, and averages sleep", () => {
    const m = buildMonth(DEC, TODAY, DISC, {
      ...EMPTY,
      pages: [
        [20261201, "u1"],
        [20261202, "u2"],
        [20261220, "u20"],
      ],
      checks: [
        [20261201, JOG, true],
        [20261202, JOG, false],
        [20261202, SMK, true],
        [20261220, JOG, true],
      ],
      sleep: [
        [20261201, 7],
        [20261202, 8],
        [20261220, 2],
      ],
    });
    expect(m.totals.logged).toBe(2);
    expect(m.totals.yes).toEqual({ [JOG]: 1, [SMK]: 1 });
    expect(m.totals.sleepAvg).toBe(7.5);
  });

  it("has no sleep average without data", () => {
    expect(buildMonth(DEC, TODAY, DISC, EMPTY).totals.sleepAvg).toBeNull();
  });
});

describe("monthQueries", () => {
  it("bounds every query to the month and inlines idents as a set literal", () => {
    const q = monthQueries(DEC, DISC);
    for (const text of Object.values(q)) if (text) expect(text).toContain("[(>= ?d 20261201)] [(<= ?d 20261231)]");
    expect(q.checks).toContain(`#{${JOG} ${SMK}}`);
    expect(q.sleep).toContain("[?p :user.property/sleep ?e] [?e :logseq.property/value ?n]");
    expect(q.titles).toContain("[?p :user.property/title ?e] [?e :block/title ?t]");
  });

  it("skips queries for things that were not discovered", () => {
    const q = monthQueries(DEC, { columns: [], sleep: null, title: null, notices: [] });
    expect(q.checks).toBeNull();
    expect(q.sleep).toBeNull();
    expect(q.titles).toBeNull();
  });
});

describe("loadMonth", () => {
  it("runs the queries and builds the model", async () => {
    const q = async (text: string) => (text.includes("?b :block/parent") || !text.includes("?u") ? [] : [[20261201, U1]]);
    const r = await loadMonth(q, DEC, TODAY, DISC, null);
    expect(r.ok).toBe(true);
    expect(r.value.rows[0].pageUuid).toBe(U1);
  });

  it("keeps the previous model when a query fails", async () => {
    const prev = buildMonth(DEC, TODAY, DISC, EMPTY);
    const r = await loadMonth(async () => { throw new Error("db"); }, DEC, TODAY, DISC, prev);
    expect(r).toEqual({ ok: false, value: prev, error: "db" });
  });
});

describe("streak", () => {
  const withChecks = (checks: [number, string, boolean][], pages: number[]) =>
    buildMonth(DEC, TODAY, DISC, { ...EMPTY, pages: pages.map((d) => [d, `u${d}`] as [number, string]), checks });

  it("counts consecutive yes days back from today", () => {
    const m = withChecks([[20261209, JOG, true], [20261210, JOG, true], [20261211, JOG, true], [20261208, JOG, false]], [20261208, 20261209, 20261210, 20261211]);
    expect(streak(m, JOG, TODAY)).toBe(3);
  });

  it("does not break on a day without a journal page", () => {
    const m = withChecks([[20261208, JOG, true], [20261210, JOG, true]], [20261208, 20261210]);
    expect(streak(m, JOG, TODAY)).toBe(2);
  });

  it("does not let an unlogged today break a streak", () => {
    const m = withChecks([[20261210, JOG, true]], [20261210, 20261211]);
    expect(streak(m, JOG, TODAY)).toBe(1);
  });

  it("breaks on a logged past day that is not yes (unset counts as not done)", () => {
    const m = withChecks([[20261209, JOG, true]], [20261209, 20261210, 20261211]);
    expect(streak(m, JOG, TODAY)).toBe(0);
  });

  it("is 0 for a month without today in it", () => {
    expect(streak(buildMonth({ year: 2026, month: 11 }, TODAY, DISC, EMPTY), JOG, TODAY)).toBe(0);
  });
});

describe("values from the graph are checked, not trusted (security)", () => {
  // The view puts sleep hours into HTML and SVG unescaped because they are numbers; a string there would be markup
  // running inside the plugin frame, which can call the Logseq API.
  const page = { ...EMPTY, pages: [[20261201, "u1"]] as [number, string][] };

  it("drops a sleep value that isn't a finite number", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...page, sleep: [[20261201, '<img src=x onerror="alert(1)">' as unknown as number]] });
    expect(m.rows[0].sleep).toBeNull();
    expect(buildMonth(DEC, TODAY, DISC, { ...page, sleep: [[20261201, Number.NaN]] }).rows[0].sleep).toBeNull();
    expect(buildMonth(DEC, TODAY, DISC, { ...page, sleep: [[20261201, 7.5]] }).rows[0].sleep).toBe(7.5);
  });

  it("keeps only sleep hours a night can have (0–24); a huge value once froze the sleep line", () => {
    const at = (h: number) => buildMonth(DEC, TODAY, DISC, { ...page, sleep: [[20261201, h]] }).rows[0].sleep;
    expect([at(1e16), at(-5), at(24.5)]).toEqual([null, null, null]);
    expect([at(0), at(24)]).toEqual([0, 24]);
  });

  it("cleans a very long bracket-heavy block quickly (the preview regexes are quadratic on raw text)", () => {
    const t0 = performance.now();
    const m = buildMonth(DEC, TODAY, DISC, { ...page, blocks: [[20261201, "a0", "Title"], [20261201, "a1", "[".repeat(100_000)]] });
    expect(performance.now() - t0).toBeLessThan(200);
    expect(m.rows[0].preview.length).toBeLessThanOrEqual(281);
  });

  it("reads only true and false as a logged habit", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...page, checks: [[20261201, JOG, "yes" as unknown as boolean]] });
    expect(m.rows[0].cells[JOG]).toBeNull();
  });

  it("ignores a title property value that isn't text instead of failing the month", () => {
    const m = buildMonth(DEC, TODAY, DISC, { ...page, titles: [[20261201, 42 as unknown as string]], blocks: [[20261201, "a0", "First block"]] });
    expect(m.rows[0].title).toBe("First block");
  });

  it("skips block and ref text that isn't a string", () => {
    const m = buildMonth(DEC, TODAY, DISC, {
      ...page,
      blocks: [[20261201, "a0", null as unknown as string], [20261201, "a1", "Real text"]],
      refs: [["r1", 7 as unknown as string]],
    });
    expect(m.rows[0].title).toBe("Real text");
  });
});
