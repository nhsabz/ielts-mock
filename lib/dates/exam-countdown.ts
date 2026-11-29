const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's date as YYYY-MM-DD in UTC. */
export function todayIsoDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Whole days from `today` to `examDate` (both YYYY-MM-DD). Negative once the exam has passed. */
export function daysUntilExam(examDate: string, today: string): number {
  const exam = Date.parse(`${examDate}T00:00:00Z`);
  const start = Date.parse(`${today}T00:00:00Z`);
  return Math.round((exam - start) / DAY_MS);
}
