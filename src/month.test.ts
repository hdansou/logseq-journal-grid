import { describe, expect, it } from "vitest";
import { dayOf, daysIn, journalDay, monthOf, nextMonth, prevMonth, range, todayDay, weekday } from "./month";

describe("journalDay", () => {
  it("packs y/m/d into the yyyymmdd int Logseq stores", () => {
    expect(journalDay(2026, 12, 1)).toBe(20261201);
    expect(journalDay(2027, 1, 9)).toBe(20270109);
  });
  it("splits it back", () => {
    expect(dayOf(20261211)).toBe(11);
    expect(monthOf(20261211)).toEqual({ year: 2026, month: 12 });
  });
});

describe("daysIn", () => {
  it("knows month lengths and leap years", () => {
    expect(daysIn({ year: 2026, month: 12 })).toBe(31);
    expect(daysIn({ year: 2026, month: 11 })).toBe(30);
    expect(daysIn({ year: 2028, month: 2 })).toBe(29);
    expect(daysIn({ year: 2100, month: 2 })).toBe(28);
  });
});

describe("weekday", () => {
  it("is 0 for Sunday, matching Date#getDay", () => {
    expect(weekday(20261201)).toBe(2); // Tuesday
    expect(weekday(20261206)).toBe(0); // Sunday
  });
});

describe("month navigation", () => {
  it("rolls the year both ways", () => {
    expect(nextMonth({ year: 2026, month: 12 })).toEqual({ year: 2027, month: 1 });
    expect(prevMonth({ year: 2027, month: 1 })).toEqual({ year: 2026, month: 12 });
    expect(nextMonth({ year: 2026, month: 5 })).toEqual({ year: 2026, month: 6 });
  });
});

describe("range", () => {
  it("gives the first and last journal-day of the month for the query", () => {
    expect(range({ year: 2026, month: 12 })).toEqual([20261201, 20261231]);
    expect(range({ year: 2028, month: 2 })).toEqual([20280201, 20280229]);
  });
});

describe("todayDay", () => {
  it("uses the local date, not UTC", () => {
    // 23:30 local on Dec 11: toISOString would already say Dec 12 in UTC-negative zones.
    expect(todayDay(new Date(2026, 11, 11, 23, 30))).toBe(20261211);
  });
});
