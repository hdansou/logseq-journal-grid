import { describe, expect, it } from "vitest";
import { SETTINGS, tagsFrom, viewFrom } from "./settings";

describe("tagsFrom", () => {
  it("defaults the sleep tag to sleep-hours, which can't be mistaken for a property called Sleep", () => {
    expect(tagsFrom(undefined)).toEqual({ habit: "habit", badHabit: "bad-habit", sleep: "sleep-hours", titleProp: "title" });
    expect(SETTINGS.find((s) => s.key === "sleepTag")?.default).toBe("sleep-hours");
  });
  it("uses trimmed settings and falls back on blanks", () => {
    expect(tagsFrom({ sleepTag: "  rest ", habitTag: "" }).sleep).toBe("rest");
    expect(tagsFrom({ habitTag: "   " }).habit).toBe("habit");
  });

  it("remembers the view, defaulting to the grid", () => {
    expect(viewFrom(undefined)).toBe("grid");
    expect(viewFrom({ view: "calendar" })).toBe("calendar");
    expect(viewFrom({ view: "nonsense" })).toBe("grid");
  });
});
