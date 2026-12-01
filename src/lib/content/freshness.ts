// Freshness of time-bound facts (docs/QUALITAET.md, K5). Every fact that can go stale
// ("seit", "baut gerade", counts, current job and study) carries the day it was last
// checked against reality. A check older than MAX_UNCHECKED_DAYS is due: the weekly
// freshness run (tests/aktualitaet, .github/workflows/uptime.yml) lists it in an issue.
// tests/unit/aktualitaet.test.ts keeps the dates consistent on every push. Nothing here
// is ever shown on the site.

/** A day as "YYYY-MM-DD": when a time-bound fact was last checked. Never shown. */
export type CheckedOn = `${number}-${number}-${number}`;

/** After this many days without a check, a time-bound fact counts as a finding (K5). */
export const MAX_UNCHECKED_DAYS = 90;

/** A calendar month, e.g. the start of a job. */
export interface MonthYear {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The UTC midnight of a "YYYY-MM-DD" day; throws on anything that is not a real day. */
export function parseCheckedOn(day: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new Error(`Not a YYYY-MM-DD day: ${day}`);
  const [year, month, date] = match.slice(1).map(Number) as [number, number, number];
  const time = Date.UTC(year, month - 1, date);
  if (new Date(time).getUTCDate() !== date) throw new Error(`No such day: ${day}`);
  return time;
}

/** Whole days from `checked` to `today` (by the UTC calendar day of `today`). */
export function daysSince(checked: CheckedOn, today: Date): number {
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  return Math.round((todayUtc - parseCheckedOn(checked)) / DAY_MS);
}

/** Checked more than MAX_UNCHECKED_DAYS ago: time to check the fact again. */
export function isDue(checked: CheckedOn, today: Date): boolean {
  return daysSince(checked, today) > MAX_UNCHECKED_DAYS;
}

/** Dated after `today`: a typo, since nobody checks in advance. */
export function isInFuture(checked: CheckedOn, today: Date): boolean {
  return daysSince(checked, today) < 0;
}

/** "03/2025" */
export function formatMonthYear({ year, month }: MonthYear): string {
  return `${String(month).padStart(2, "0")}/${year}`;
}

/** Compares two months: negative if `a` is earlier, 0 if equal, positive if later. */
export function compareMonths(a: MonthYear, b: MonthYear): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/** The month `today` falls in (UTC). */
export function monthOf(today: Date): MonthYear {
  return { year: today.getUTCFullYear(), month: today.getUTCMonth() + 1 };
}
