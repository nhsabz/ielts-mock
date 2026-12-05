import type { Attempt } from "@/lib/attempts/types";
import type { QuestionGroupType } from "@/lib/content/schema";
import { roundBand } from "@/lib/grading/bands";
import { SKILLS, type Skill } from "@/lib/skills";

/**
 * Progress numbers for the dashboard and reports. Pure functions over the
 * user's submitted attempts, so they are easy to test.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Bangladesh time (UTC+6, no daylight saving): the app's home time zone for "this week" and day buckets. */
export const HOME_OFFSET_MS = 6 * 60 * 60 * 1000;
/** A question type is "weak" below this share correct. Same as the result page's Focus tag. */
export const WEAK_BELOW = 0.6;
/** At least this many questions of a type before calling it weak, so one wrong answer doesn't count. */
export const WEAK_MIN_QUESTIONS = 3;

type Submitted = Attempt & { submittedAt: string };

export function submittedOnly(attempts: Attempt[]): Submitted[] {
  return attempts
    .filter((a): a is Submitted => a.submittedAt !== null)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export type LatestBand = { band: number; attemptId: string; submittedAt: string };

/** The most recent band for each skill (attempts without a band yet, like ungraded essays, are skipped). */
export function latestBands(attempts: Attempt[]): Partial<Record<Skill, LatestBand>> {
  const out: Partial<Record<Skill, LatestBand>> = {};
  for (const a of submittedOnly(attempts)) {
    if (a.band === null || out[a.skill]) continue;
    out[a.skill] = { band: a.band, attemptId: a.id, submittedAt: a.submittedAt };
  }
  return out;
}

/** Overall band from the latest band per skill, rounded the official way. `skills` says how many it is based on. */
export function overallEstimate(latest: Partial<Record<Skill, LatestBand>>): { band: number; skills: number } | null {
  const bands = SKILLS.flatMap((s) => (latest[s] ? [latest[s].band] : []));
  if (bands.length === 0) return null;
  return { band: roundBand(bands.reduce((sum, b) => sum + b, 0) / bands.length), skills: bands.length };
}

/** Start of the given day (00:00 Bangladesh time) as a UTC timestamp. */
function startOfHomeDay(ms: number): number {
  return Math.floor((ms + HOME_OFFSET_MS) / DAY_MS) * DAY_MS - HOME_OFFSET_MS;
}

/** The home-time date (YYYY-MM-DD) of a timestamp. */
export function homeDate(ms: number): string {
  return new Date(ms + HOME_OFFSET_MS).toISOString().slice(0, 10);
}

export type DayMinutes = { date: string; minutes: number };

/** Practice minutes per day for the last `days` days (oldest first, today last) and the total. */
export function practiceMinutes(attempts: Attempt[], now: number, days = 7): { total: number; byDay: DayMinutes[] } {
  const today = startOfHomeDay(now);
  const byDay: DayMinutes[] = Array.from({ length: days }, (_, i) => ({
    date: homeDate(today - (days - 1 - i) * DAY_MS),
    minutes: 0,
  }));
  const seconds = new Map<string, number>();
  for (const a of submittedOnly(attempts)) {
    const at = Date.parse(a.submittedAt);
    if (at < today - (days - 1) * DAY_MS || at > now) continue;
    const date = homeDate(at);
    seconds.set(date, (seconds.get(date) ?? 0) + (a.timeSpentSec ?? 0));
  }
  for (const day of byDay) day.minutes = Math.round((seconds.get(day.date) ?? 0) / 60);
  return { total: byDay.reduce((sum, d) => sum + d.minutes, 0), byDay };
}

export type WeakType = { skill: "reading" | "listening"; type: QuestionGroupType; correct: number; total: number; share: number };

/** Reading/Listening question types answered correctly less than 60% of the time in the last `days` days, weakest first. */
export function weakQuestionTypes(attempts: Attempt[], now: number, days = 90, limit = 5): WeakType[] {
  const since = now - days * DAY_MS;
  const totals = new Map<string, { skill: "reading" | "listening"; type: QuestionGroupType; correct: number; total: number }>();
  for (const a of submittedOnly(attempts)) {
    if ((a.skill !== "reading" && a.skill !== "listening") || Date.parse(a.submittedAt) < since) continue;
    for (const row of a.result?.byType ?? []) {
      const key = `${a.skill}:${row.key}`;
      const entry = totals.get(key) ?? { skill: a.skill, type: row.key as QuestionGroupType, correct: 0, total: 0 };
      entry.correct += row.correct;
      entry.total += row.total;
      totals.set(key, entry);
    }
  }
  return [...totals.values()]
    .map((t) => ({ ...t, share: t.total > 0 ? t.correct / t.total : 0 }))
    .filter((t) => t.total >= WEAK_MIN_QUESTIONS && t.share < WEAK_BELOW)
    .sort((a, b) => a.share - b.share || b.total - a.total)
    .slice(0, limit);
}

/** Start of this week (Monday 00:00 Bangladesh time). */
export function startOfHomeWeek(now: number): number {
  const today = startOfHomeDay(now);
  const weekday = new Date(today + HOME_OFFSET_MS).getUTCDay(); // 0 = Sunday
  return today - ((weekday + 6) % 7) * DAY_MS;
}

export function testsThisWeek(attempts: Attempt[], now: number): number {
  const since = startOfHomeWeek(now);
  return submittedOnly(attempts).filter((a) => Date.parse(a.submittedAt) >= since).length;
}

export function bestBand(attempts: Attempt[]): number | null {
  const bands = submittedOnly(attempts).flatMap((a) => (a.band === null ? [] : [a.band]));
  return bands.length ? Math.max(...bands) : null;
}

export const REPORT_PERIODS = ["all", "7", "30", "90"] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];
export type ReportFilters = { skill: Skill | "all"; period: ReportPeriod };

/** Reads filters from the URL, falling back to "all" for anything unexpected. */
export function parseReportFilters(params: Record<string, string | string[] | undefined>): ReportFilters {
  const skill = typeof params.skill === "string" && (SKILLS as readonly string[]).includes(params.skill) ? (params.skill as Skill) : "all";
  const period =
    typeof params.period === "string" && (REPORT_PERIODS as readonly string[]).includes(params.period)
      ? (params.period as ReportPeriod)
      : "all";
  return { skill, period };
}

export function filterAttempts(attempts: Attempt[], filters: ReportFilters, now: number): Submitted[] {
  const since = filters.period === "all" ? -Infinity : now - Number(filters.period) * DAY_MS;
  return submittedOnly(attempts).filter(
    (a) => (filters.skill === "all" || a.skill === filters.skill) && Date.parse(a.submittedAt) >= since,
  );
}
