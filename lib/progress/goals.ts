import { z } from "zod";
import type { Attempt } from "@/lib/attempts/types";
import { homeDate } from "@/lib/reports/summary";

export type Goals = { minutes: number; questions: number; tasks: number };

export const DEFAULT_GOALS: Goals = { minutes: 30, questions: 20, tasks: 2 };

export const goalsSchema = z.object({
  minutes: z.coerce.number().int().min(5).max(300),
  questions: z.coerce.number().int().min(0).max(500),
  tasks: z.coerce.number().int().min(0).max(10),
});

/** Roughly how long one flashcard takes, so card reviews count towards practice minutes. */
export const SECONDS_PER_FLASHCARD = 15;

/**
 * What the student did today (home time): practice minutes from finished
 * tests and flashcards, questions answered (Reading/Listening questions and
 * flashcards) and study tasks ticked off.
 */
export function todayProgress(
  input: { attempts: Attempt[]; taskTimes: string[]; reviewTimes: string[] },
  today: string,
): Goals {
  const isToday = (at: string) => homeDate(Date.parse(at)) === today;
  const tests = input.attempts.filter((a) => a.submittedAt !== null && isToday(a.submittedAt));
  const cards = input.reviewTimes.filter(isToday).length;
  const seconds = tests.reduce((sum, a) => sum + (a.timeSpentSec ?? 0), 0) + cards * SECONDS_PER_FLASHCARD;
  const questions =
    tests.reduce((sum, a) => sum + (a.skill === "reading" || a.skill === "listening" ? (a.totalQuestions ?? 0) : 0), 0) + cards;
  return { minutes: Math.round(seconds / 60), questions, tasks: input.taskTimes.filter(isToday).length };
}
