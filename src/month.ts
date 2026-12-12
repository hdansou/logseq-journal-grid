/** Date math on Logseq's journal-day ints (yyyymmdd). Months are 1-based throughout. */

export type JournalDay = number;
export interface Month {
  year: number;
  month: number;
}

export const journalDay = (year: number, month: number, day: number): JournalDay => year * 10000 + month * 100 + day;

export const dayOf = (d: JournalDay): number => d % 100;

export const monthOf = (d: JournalDay): Month => ({ year: Math.floor(d / 10000), month: Math.floor(d / 100) % 100 });

/** Day 0 of the next month is the last day of this one. */
export const daysIn = (m: Month): number => new Date(m.year, m.month, 0).getDate();

const toDate = (d: JournalDay): Date => {
  const m = monthOf(d);
  return new Date(m.year, m.month - 1, dayOf(d));
};

/** 0 = Sunday, as Date#getDay. */
export const weekday = (d: JournalDay): number => toDate(d).getDay();

export const nextMonth = (m: Month): Month => (m.month === 12 ? { year: m.year + 1, month: 1 } : { ...m, month: m.month + 1 });

export const prevMonth = (m: Month): Month => (m.month === 1 ? { year: m.year - 1, month: 12 } : { ...m, month: m.month - 1 });

/** Inclusive bounds for the month's journal query. */
export const range = (m: Month): [JournalDay, JournalDay] => [journalDay(m.year, m.month, 1), journalDay(m.year, m.month, daysIn(m))];

/** Today in the local zone: never toISOString, which is UTC. */
export const todayDay = (now: Date = new Date()): JournalDay => journalDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
