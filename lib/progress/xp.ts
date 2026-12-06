import type { Skill } from "@/lib/skills";
import { homeDate } from "@/lib/reports/summary";

/**
 * XP is worked out from what the student has finished (tests, the
 * diagnostic, study tasks, flashcards), never stored as a counter, so it
 * can't drift or be changed from the browser.
 */

export const XP_RULES = {
  /** A Reading or Listening test (any length). */
  objectiveTest: 30,
  /** A Writing or Speaking test: more work, so more XP. */
  productiveTest: 40,
  diagnostic: 50,
  studyTask: 10,
  flashcard: 2,
  /** Flashcard XP per day stops here, so XP still rewards variety. */
  flashcardDailyCap: 50,
} as const;

export type Activity =
  | { kind: "test"; skill: Skill; at: string }
  | { kind: "diagnostic"; at: string }
  | { kind: "task"; at: string }
  | { kind: "flashcard"; at: string };

export function xpForTest(skill: Skill): number {
  return skill === "reading" || skill === "listening" ? XP_RULES.objectiveTest : XP_RULES.productiveTest;
}

function xpOf(activity: Activity): number {
  switch (activity.kind) {
    case "test":
      return xpForTest(activity.skill);
    case "diagnostic":
      return XP_RULES.diagnostic;
    case "task":
      return XP_RULES.studyTask;
    case "flashcard":
      return XP_RULES.flashcard;
  }
}

/** XP per home-time day (YYYY-MM-DD), with the daily flashcard cap applied. */
export function xpByDay(activities: Activity[]): Map<string, number> {
  const other = new Map<string, number>();
  const cards = new Map<string, number>();
  for (const activity of activities) {
    const day = homeDate(Date.parse(activity.at));
    const target = activity.kind === "flashcard" ? cards : other;
    target.set(day, (target.get(day) ?? 0) + xpOf(activity));
  }
  const days = new Map(other);
  for (const [day, xp] of cards) days.set(day, (days.get(day) ?? 0) + Math.min(xp, XP_RULES.flashcardDailyCap));
  return days;
}

export function totalXp(byDay: ReadonlyMap<string, number>): number {
  let total = 0;
  for (const xp of byDay.values()) total += xp;
  return total;
}
