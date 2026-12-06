"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { answersSchema, attemptStateSchema } from "@/lib/attempts/types";
import { requireUser } from "@/lib/auth/require-user";
import { createAttempt, finalizeAttempt, getOwnAttempt, listOwnAttempts, saveAttemptProgress } from "@/lib/db/attempts";
import { getAnswerKey, getListeningTest, getReadingTest, getSpeakingTest, getWritingTest } from "@/lib/db/content";
import { scoreAttempt } from "@/lib/scoring/score";

const startSkill = z.enum(["reading", "listening", "writing", "speaking"]);

const startSchema = z.discriminatedUnion("mode", [
  z.object({ skill: startSkill, testId: z.string().min(1).max(80), mode: z.literal("exam") }),
  z.object({
    skill: startSkill,
    testId: z.string().min(1).max(80),
    mode: z.literal("practice"),
    timer: z.enum(["untimed", "timed"]),
  }),
]);

/** Starts (or resumes) an attempt and opens the test screen. */
export async function startAttempt(formData: FormData) {
  const { user } = await requireUser();
  const parsed = startSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect("/dashboard");
  }
  const input = parsed.data;

  const test = await loadTest(input.skill, input.testId);
  if (!test) {
    redirect(`/${input.skill}`);
  }

  const open = (await listOwnAttempts(user, input.skill)).find((a) => a.testId === test.id && !a.submittedAt);
  const attemptId =
    open?.id ??
    (await createAttempt(user, {
      skill: input.skill,
      testId: test.id,
      mode: input.mode,
      // A Listening exam is paced by the audio and a 2-minute review, not a fixed countdown.
      timed: input.mode === "exam" ? input.skill !== "listening" && input.skill !== "speaking" : input.timer === "timed",
      durationMin: test.durationMin,
    }));

  redirect(`/${input.skill}/${test.id}/test?attempt=${attemptId}`);
}

function loadTest(skill: z.infer<typeof startSkill>, testId: string) {
  if (skill === "reading") return getReadingTest(testId);
  if (skill === "listening") return getListeningTest(testId);
  if (skill === "speaking") return getSpeakingTest(testId);
  return getWritingTest(testId);
}

const progressSchema = z.object({
  attemptId: z.uuid(),
  answers: answersSchema,
  state: attemptStateSchema,
});

export type SaveResult = { ok: boolean };

/** Autosave from the test screen. */
export async function saveProgress(input: unknown): Promise<SaveResult> {
  const { user } = await requireUser();
  const parsed = progressSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const ok = await saveAttemptProgress(user, parsed.data.attemptId, parsed.data.answers, parsed.data.state);
  return { ok };
}

export type SubmitResult = { ok: false; error: "invalid" | "not_found" | "failed" };

/** Marks a Reading attempt on the server and opens the result page. */
export async function submitReadingAttempt(input: unknown): Promise<SubmitResult> {
  return submitScoredAttempt("reading", input);
}

/** Marks a Listening attempt on the server and opens the result page. */
export async function submitListeningAttempt(input: unknown): Promise<SubmitResult> {
  return submitScoredAttempt("listening", input);
}

async function submitScoredAttempt(skill: "reading" | "listening", input: unknown): Promise<SubmitResult> {
  const { user } = await requireUser();
  const parsed = progressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const attempt = await getOwnAttempt(user, parsed.data.attemptId);
  if (!attempt || attempt.skill !== skill || !attempt.testId) return { ok: false, error: "not_found" };
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`, RedirectType.replace);

  const key = await getAnswerKey(attempt.testId);
  if (!key || key.skill !== skill) return { ok: false, error: "not_found" };

  const { rawScore, totalQuestions, band, ...result } = scoreAttempt(key, parsed.data.answers);
  const saved = await finalizeAttempt(user, attempt, {
    answers: parsed.data.answers,
    state: parsed.data.state,
    rawScore,
    totalQuestions,
    band,
    result,
  });
  if (!saved) {
    const latest = await getOwnAttempt(user, attempt.id);
    if (!latest?.submittedAt) return { ok: false, error: "failed" };
  }
  redirect(`/results/${attempt.id}`, RedirectType.replace);
}
