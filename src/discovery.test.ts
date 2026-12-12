import { describe, expect, it } from "vitest";
import { discover, loadDiscovery, type PropRow, type Tags } from "./discovery";

const TAGS: Tags = { habit: "habit", badHabit: "bad-habit", sleep: "sleep", titleProp: "title" };
// [ident, title, type, order, tag title]
const row = (ident: string, title: string, type: string, order: string, tag: string): PropRow => [ident, title, type, order, tag];

describe("discover", () => {
  it("returns no columns and no sleep for an empty graph", () => {
    expect(discover([], TAGS)).toEqual({ columns: [], sleep: null, title: null, notices: [] });
  });

  it("turns checkbox properties tagged #habit into columns, ordered by :block/order", () => {
    const r = discover(
      [
        row(":user.property/med-x1", "Meditation", "checkbox", "b2", "habit"),
        row(":user.property/jog-x2", "Jogging", "checkbox", "b1", "habit"),
        row(":user.property/jog-x2", "Jogging", "checkbox", "b1", "Property"),
      ],
      TAGS,
    );
    expect(r.columns).toEqual([
      { ident: ":user.property/jog-x2", title: "Jogging", bad: false },
      { ident: ":user.property/med-x1", title: "Meditation", bad: false },
    ]);
  });

  it("marks #bad-habit, with or without #habit too", () => {
    const r = discover(
      [
        row(":user.property/smk", "Smoking", "checkbox", "a1", "habit"),
        row(":user.property/smk", "Smoking", "checkbox", "a1", "bad-habit"),
        row(":user.property/scr", "Screentime", "checkbox", "a2", "bad-habit"),
      ],
      TAGS,
    );
    expect(r.columns.map((c) => [c.title, c.bad])).toEqual([
      ["Smoking", true],
      ["Screentime", true],
    ]);
  });

  it("matches tag titles case-insensitively", () => {
    expect(discover([row(":user.property/a", "A", "checkbox", "a", "Habit")], TAGS).columns).toHaveLength(1);
  });

  it("skips a non-checkbox habit with a notice", () => {
    const r = discover([row(":user.property/pages", "Pages read", "number", "a", "habit")], TAGS);
    expect(r.columns).toEqual([]);
    expect(r.notices).toEqual(["Pages read is a number property; habits must be checkboxes."]);
  });

  it("takes the first number property tagged #sleep and notes the rest", () => {
    const r = discover(
      [
        row(":user.property/sleep2", "Nap", "number", "b", "sleep"),
        row(":user.property/sleep1", "Sleep", "number", "a", "sleep"),
        row(":user.property/bed", "Bedtime", "datetime", "c", "sleep"),
      ],
      TAGS,
    );
    expect(r.sleep).toBe(":user.property/sleep1");
    expect(r.notices).toEqual([
      "Bedtime is a datetime property; sleep must be a number of hours.",
      "Nap is also tagged #sleep; using Sleep.",
    ]);
  });

  it("finds the day-title property by name, text types only", () => {
    const r = discover(
      [
        row(":user.property/title-q1", "Title", "default", "a", "Property"),
        row(":user.property/title-q2", "title", "checkbox", "b", "Property"),
      ],
      TAGS,
    );
    expect(r.title).toBe(":user.property/title-q1");
  });

  it("falls back to the title when order is missing", () => {
    const r = discover(
      [row(":user.property/b", "Bravo", "checkbox", "", "habit"), row(":user.property/a", "Alpha", "checkbox", "", "habit")],
      TAGS,
    );
    expect(r.columns.map((c) => c.title)).toEqual(["Alpha", "Bravo"]);
  });

  it("compares order keys by character code, as fractional indexes are ('B' < 'a'), not by locale", () => {
    const r = discover(
      [row(":user.property/x", "Lower", "checkbox", "a0", "habit"), row(":user.property/y", "Upper", "checkbox", "Zz", "habit")],
      TAGS,
    );
    expect(r.columns.map((c) => c.title)).toEqual(["Upper", "Lower"]);
  });
});

describe("discover: idents go into Datalog, so only keyword-shaped ones are used (security)", () => {
  it("skips a property whose ident could break out of a query, with a notice", () => {
    const r = discover(
      [
        row(":user.property/ok-1+x", "Fine", "checkbox", "a0", "habit"),
        row(':user.property/x] [(foo)] "', "Odd", "checkbox", "a1", "habit"),
      ],
      TAGS,
    );
    expect(r.columns.map((c) => c.title)).toEqual(["Fine"]);
    expect(r.notices.join(" ")).toContain("Odd");
  });

  it("applies the same check to the sleep and title properties", () => {
    const r = discover([row(":user.property/s ]", "Sleep", "number", "", "sleep"), row(":user.property/t ]", "title", "default", "", "x")], TAGS);
    expect(r.sleep).toBeNull();
    expect(r.title).toBeNull();
  });
});

describe("loadDiscovery", () => {
  const prev = { columns: [{ ident: ":user.property/a", title: "A", bad: false }], sleep: null, title: null, notices: [] };

  it("runs the query and discovers", async () => {
    const r = await loadDiscovery(async () => [row(":user.property/a", "A", "checkbox", "a", "habit")], TAGS, null);
    expect(r.ok).toBe(true);
    expect(r.value.columns).toHaveLength(1);
  });

  it("keeps the previous result when the query fails", async () => {
    const r = await loadDiscovery(async () => { throw new Error("boom"); }, TAGS, prev);
    expect(r).toEqual({ ok: false, value: prev, error: "boom" });
  });

  it("returns an empty result on a first-load failure", async () => {
    const r = await loadDiscovery(async () => { throw new Error("boom"); }, TAGS, null);
    expect(r.ok).toBe(false);
    expect(r.value.columns).toEqual([]);
  });
});
