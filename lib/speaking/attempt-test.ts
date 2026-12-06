import "server-only";
import type { Attempt } from "@/lib/attempts/types";
import { getSpeakingTest } from "@/lib/db/content";
import { speakingSteps, type SpeakingStep } from "./steps";

export type SpeakingAttemptTest = { title: string | null; steps: SpeakingStep[] };

/** The questions of a Speaking attempt: from the test, or the student's own cue card. */
export async function speakingTestFor(attempt: Attempt): Promise<SpeakingAttemptTest | null> {
  if (attempt.mode === "custom") {
    const custom = attempt.state.speakingCustom;
    return custom ? { title: null, steps: speakingSteps({ custom }) } : null;
  }
  if (!attempt.testId) return null;
  const test = await getSpeakingTest(attempt.testId);
  return test ? { title: test.title, steps: speakingSteps(test) } : null;
}
