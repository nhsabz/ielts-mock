import "server-only";
import type { AuthUser } from "@/lib/auth/session";
import { listSubmittedAttempts } from "@/lib/db/attempts";
import { listCompletedDiagnosticTimes } from "@/lib/db/diagnostic";
import { getGoals } from "@/lib/db/goals";
import { listDoneTaskTimes } from "@/lib/db/study-plan";
import { listReviewTimes } from "@/lib/db/vocab";
import { homeDate } from "@/lib/reports/summary";
import { todayProgress, type Goals } from "./goals";
import { streaks } from "./streak";
import { totalXp, xpByDay, type Activity } from "./xp";

export type ProgressSummary = {
  today: string;
  xpTotal: number;
  xpToday: number;
  xpByDay: Map<string, number>;
  streak: { current: number; best: number };
  goals: Goals;
  done: Goals;
};

/** XP, streak and today's goals for the signed-in student. */
export async function loadProgress(user: AuthUser, now: number): Promise<ProgressSummary> {
  const [attempts, diagnostics, taskTimes, reviewTimes, goals] = await Promise.all([
    listSubmittedAttempts(user),
    listCompletedDiagnosticTimes(user),
    listDoneTaskTimes(user),
    listReviewTimes(user, "1970-01-01T00:00:00.000Z"),
    getGoals(user),
  ]);
  const activities: Activity[] = [
    ...attempts.flatMap((a): Activity[] => (a.submittedAt ? [{ kind: "test", skill: a.skill, at: a.submittedAt }] : [])),
    ...diagnostics.map((at): Activity => ({ kind: "diagnostic", at })),
    ...taskTimes.map((at): Activity => ({ kind: "task", at })),
    ...reviewTimes.map((at): Activity => ({ kind: "flashcard", at })),
  ];
  const today = homeDate(now);
  const byDay = xpByDay(activities);
  return {
    today,
    xpTotal: totalXp(byDay),
    xpToday: byDay.get(today) ?? 0,
    xpByDay: byDay,
    streak: streaks(new Set(byDay.keys()), today),
    goals,
    done: todayProgress({ attempts, taskTimes, reviewTimes }, today),
  };
}
