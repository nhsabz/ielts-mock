"use server";

import { RedirectType, redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { answersSchema } from "@/lib/attempts/types";
import { requireUser } from "@/lib/auth/require-user";
import { createAttempt, getOwnAttempt, saveAttemptProgress } from "@/lib/db/attempts";
import { ensureJobsForAttempt, listGrading, retryGrading, runGradingWorker } from "@/lib/db/grading";
import { MAX_UPLOAD_BYTES, isUploadType, uploadTaskImage } from "@/lib/db/uploads";
import { listWritingSubmissions, submitWriting } from "@/lib/db/writing";
import { countWords } from "@/lib/writing/word-count";
import { writingTasksFor } from "@/lib/writing/tasks";

export type CustomQuestionError = "prompt_short" | "prompt_long" | "image_type" | "image_size" | "failed";
export type CustomQuestionState = { error?: CustomQuestionError };

const customSchema = z.object({
  taskNo: z.enum(["1", "2"]).transform(Number),
  prompt: z.string().trim(),
});

/** Starts a "custom question" Writing attempt with the student's own prompt (and Task 1 chart). */
export async function startCustomWriting(_previous: CustomQuestionState, formData: FormData): Promise<CustomQuestionState> {
  const { user } = await requireUser();
  const parsed = customSchema.safeParse({ taskNo: formData.get("taskNo"), prompt: formData.get("prompt") ?? "" });
  if (!parsed.success) return { error: "failed" };
  const { taskNo, prompt } = parsed.data;
  if (prompt.length < 20) return { error: "prompt_short" };
  if (prompt.length > 5000) return { error: "prompt_long" };

  const image = formData.get("image");
  const file = taskNo === 1 && image instanceof File && image.size > 0 ? image : null;
  if (file && !isUploadType(file.type)) return { error: "image_type" };
  if (file && file.size > MAX_UPLOAD_BYTES) return { error: "image_size" };

  let attemptId: string;
  try {
    attemptId = await createAttempt(user, { skill: "writing", testId: null, mode: "custom", timed: false, durationMin: null });
    const imagePath = file ? await uploadTaskImage(user, attemptId, file) : undefined;
    const saved = await saveAttemptProgress(user, attemptId, {}, {
      custom: { taskNo: taskNo as 1 | 2, prompt, ...(imagePath ? { imagePath } : {}) },
    });
    if (!saved) return { error: "failed" };
  } catch {
    return { error: "failed" };
  }
  redirect(`/writing/custom/${attemptId}`);
}

const submitSchema = z.object({ attemptId: z.uuid(), answers: answersSchema });

export type WritingSubmitResult = { ok: false; error: "invalid" | "not_found" | "failed" };

/** Grades queued essays after the response has been sent, so submitting stays fast. */
function gradeInBackground(): void {
  after(async () => {
    try {
      await runGradingWorker();
    } catch (error) {
      console.error("grading: worker failed", (error as Error).message);
    }
  });
}

/** Saves the essays as "pending", queues them for AI grading and opens the result page. */
export async function submitWritingAttempt(input: unknown): Promise<WritingSubmitResult> {
  const { user } = await requireUser();
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const attempt = await getOwnAttempt(user, parsed.data.attemptId);
  if (!attempt || attempt.skill !== "writing") return { ok: false, error: "not_found" };
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`, RedirectType.replace);

  const loaded = await writingTasksFor(attempt);
  if (!loaded) return { ok: false, error: "not_found" };

  const tasks = loaded.tasks.map((task) => {
    const value = parsed.data.answers[`task${task.taskNo}`];
    const essay = typeof value === "string" ? value.trim() : "";
    return {
      taskNo: task.taskNo,
      prompt: task.prompt,
      essay,
      wordCount: countWords(essay),
      minWords: task.minWords,
      imagePath: task.imagePath,
    };
  });

  let saved = false;
  try {
    saved = await submitWriting(user, attempt.id, tasks);
  } catch {
    return { ok: false, error: "failed" };
  }
  if (!saved) {
    const latest = await getOwnAttempt(user, attempt.id);
    if (!latest?.submittedAt) return { ok: false, error: "failed" };
  }
  try {
    // The essays are saved either way; the scheduled sweep queues them if this fails.
    await ensureJobsForAttempt(user, attempt.id);
    gradeInBackground();
  } catch (error) {
    console.error("grading: could not queue essays", (error as Error).message);
  }
  redirect(`/results/${attempt.id}`, RedirectType.replace);
}

const retrySchema = z.object({ attemptId: z.uuid() });

export type RetryGradingResult = { ok: boolean };

/** "Retry grading" on the result page: puts failed essays back in the queue. */
export async function retryWritingGrading(input: unknown): Promise<RetryGradingResult> {
  const { user } = await requireUser();
  const parsed = retrySchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const essays = await listWritingSubmissions(user, parsed.data.attemptId);
  const grading = await listGrading(user, essays.map((e) => e.id));
  const failed = essays.filter((e) => grading.get(e.id)?.job?.status === "failed").map((e) => e.id);
  try {
    // Essays held back by the daily limit or a failed queue step get a job here too.
    await ensureJobsForAttempt(user, parsed.data.attemptId);
    await retryGrading(user, failed);
  } catch {
    return { ok: false };
  }
  gradeInBackground();
  return { ok: true };
}
