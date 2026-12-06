"use server";

import { RedirectType, redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAttempt, finalizeAttempt, getOwnAttempt, saveAttemptProgress } from "@/lib/db/attempts";
import { runGradingWorker } from "@/lib/db/grading";
import { MAX_RECORDING_BYTES, saveRecording } from "@/lib/db/speaking";
import { queueSpeakingAttempt, retrySpeakingGrading } from "@/lib/db/speaking-grading";
import { speakingTestFor } from "@/lib/speaking/attempt-test";
import { bulletsFromText } from "@/lib/speaking/steps";
import { wavDurationSec } from "@/lib/speaking/wav";

/** Grades queued tests after the response has been sent, so submitting stays fast. */
function gradeInBackground(): void {
  after(async () => {
    try {
      await runGradingWorker();
    } catch (error) {
      console.error("grading: worker failed", (error as Error).message);
    }
  });
}

async function ownOpenSpeakingAttempt(attemptId: string) {
  const { user } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt || attempt.skill !== "speaking" || attempt.submittedAt) return null;
  return { user, attempt };
}

const answerSchema = z.object({
  attemptId: z.uuid(),
  partNo: z.enum(["1", "2", "3"]).transform(Number),
  position: z.coerce.number().int().min(0).max(11),
});

export type SaveAnswerResult = { ok: true; durationSec: number } | { ok: false; error: "invalid" | "not_found" | "too_long" | "failed" };

/** Stores one recorded answer. The question text and length come from the server, not the browser. */
export async function saveSpeakingAnswer(formData: FormData): Promise<SaveAnswerResult> {
  const parsed = answerSchema.safeParse({
    attemptId: formData.get("attemptId"),
    partNo: formData.get("partNo"),
    position: formData.get("position"),
  });
  const audio = formData.get("audio");
  if (!parsed.success || !(audio instanceof File) || audio.size === 0) return { ok: false, error: "invalid" };
  if (audio.size > MAX_RECORDING_BYTES) return { ok: false, error: "too_long" };

  const owned = await ownOpenSpeakingAttempt(parsed.data.attemptId);
  if (!owned) return { ok: false, error: "not_found" };
  const test = await speakingTestFor(owned.attempt);
  const step = test?.steps.find((s) => s.partNo === parsed.data.partNo && s.position === parsed.data.position);
  if (!step) return { ok: false, error: "not_found" };

  const bytes = new Uint8Array(await audio.arrayBuffer());
  const durationSec = wavDurationSec(bytes);
  if (durationSec <= 0) return { ok: false, error: "invalid" };
  // A little slack over the limit for the moment recording stops.
  if (durationSec > step.maxSeconds + 5) return { ok: false, error: "too_long" };

  try {
    await saveRecording(owned.user, owned.attempt.id, {
      partNo: step.partNo,
      position: step.position,
      question: step.question,
      bytes,
      durationSec,
    });
  } catch {
    return { ok: false, error: "failed" };
  }
  return { ok: true, durationSec };
}

export type SpeakingSubmitResult = { ok: false; error: "invalid" | "not_found" | "failed" };

/** Closes the test, queues it for AI grading and opens the result page. */
export async function submitSpeakingAttempt(input: unknown): Promise<SpeakingSubmitResult> {
  const parsed = z.object({ attemptId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { user } = await requireUser();
  const attempt = await getOwnAttempt(user, parsed.data.attemptId);
  if (!attempt || attempt.skill !== "speaking") return { ok: false, error: "not_found" };
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`, RedirectType.replace);

  const closed = await finalizeAttempt(user, attempt, {
    answers: {},
    rawScore: null,
    totalQuestions: null,
    band: null,
    result: null,
  });
  if (!closed) {
    const latest = await getOwnAttempt(user, attempt.id);
    if (!latest?.submittedAt) return { ok: false, error: "failed" };
  }
  try {
    // The test is saved either way; the scheduled sweep queues it if this fails.
    if ((await queueSpeakingAttempt(user.id, attempt.id)) === "queued") gradeInBackground();
  } catch (error) {
    console.error("grading: could not queue Speaking test", (error as Error).message);
  }
  redirect(`/results/${attempt.id}`, RedirectType.replace);
}

/** "Retry grading" on the result page. */
export async function retrySpeakingAttemptGrading(input: unknown): Promise<{ ok: boolean }> {
  const parsed = z.object({ attemptId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false };
  const { user } = await requireUser();
  const attempt = await getOwnAttempt(user, parsed.data.attemptId);
  if (!attempt || attempt.skill !== "speaking" || !attempt.submittedAt) return { ok: false };
  try {
    const ok = await retrySpeakingGrading(user, attempt.id);
    if (ok) gradeInBackground();
    return { ok };
  } catch {
    return { ok: false };
  }
}

export type CustomCueCardError = "topic_short" | "topic_long" | "failed";
export type CustomCueCardState = { error?: CustomCueCardError };

/** Starts a "custom cue card" attempt: Part 2 only, with the student's own topic. */
export async function startCustomSpeaking(_previous: CustomCueCardState, formData: FormData): Promise<CustomCueCardState> {
  const { user } = await requireUser();
  const topic = String(formData.get("topic") ?? "").trim();
  if (topic.length < 10) return { error: "topic_short" };
  if (topic.length > 300) return { error: "topic_long" };
  const bullets = bulletsFromText(String(formData.get("bullets") ?? "")).map((b) => b.slice(0, 200));
  const finalLine = String(formData.get("finalLine") ?? "").trim().slice(0, 300);

  let attemptId: string;
  try {
    attemptId = await createAttempt(user, { skill: "speaking", testId: null, mode: "custom", timed: false, durationMin: null });
    const saved = await saveAttemptProgress(user, attemptId, {}, { speakingCustom: { topic, bullets, finalLine } });
    if (!saved) return { error: "failed" };
  } catch {
    return { error: "failed" };
  }
  redirect(`/speaking/custom/${attemptId}`);
}
