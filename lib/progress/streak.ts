import { addDays } from "@/lib/vocab/sm2";

/**
 * A streak is a run of days (Bangladesh time) with at least one finished
 * activity. Today still counts as "kept" until it ends, so a streak that
 * reached yesterday is shown as current.
 */
export function streaks(activeDays: ReadonlySet<string>, today: string): { current: number; best: number } {
  let start = activeDays.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (activeDays.has(start)) {
    current += 1;
    start = addDays(start, -1);
  }

  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...activeDays].sort()) {
    run = previous !== null && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best: Math.max(best, current) };
}

/** "YYYY-MM" of a date, and of the month before/after. */
export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 2000, (m ?? 1) - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** The month as weeks of 7 days starting on Monday; days outside the month are null. */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: weekday }, () => null);
  for (let day = first; monthOf(day) === month; day = addDays(day, 1)) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
