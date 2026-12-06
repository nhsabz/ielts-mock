import type { Attempt } from "./types";

export type TestStatus = "not_started" | "in_progress" | "completed";

export type TestProgress = {
  status: TestStatus;
  bestBand: number | null;
  openAttemptId: string | null;
};

/** Library status for each test from the user's attempts (newest first). */
export function progressByTest(attempts: Attempt[]): Map<string, TestProgress> {
  const progress = new Map<string, TestProgress>();
  for (const attempt of attempts) {
    if (!attempt.testId) continue;
    const current = progress.get(attempt.testId) ?? { status: "not_started", bestBand: null, openAttemptId: null };
    if (attempt.submittedAt) {
      current.status = "completed";
      if (attempt.band !== null && (current.bestBand === null || attempt.band > current.bestBand)) {
        current.bestBand = attempt.band;
      }
    } else {
      current.openAttemptId ??= attempt.id;
      if (current.status === "not_started") current.status = "in_progress";
    }
    progress.set(attempt.testId, current);
  }
  return progress;
}
