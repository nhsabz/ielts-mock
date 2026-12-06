import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { closeMockAttempt } from "./attempts";
import { createSupabaseServerClient } from "./supabase-server";

export const SUBMISSION_STATUSES = ["pending", "grading", "graded", "failed"] as const;

export type WritingTaskSubmission = {
  taskNo: 1 | 2;
  prompt: string;
  essay: string;
  wordCount: number;
  minWords: number;
  imagePath?: string;
};

export type WritingSubmission = WritingTaskSubmission & {
  id: string;
  attemptId: string;
  status: (typeof SUBMISSION_STATUSES)[number];
  createdAt: string;
};

const rowSchema = z.object({
  id: z.string(),
  attempt_id: z.string(),
  task_no: z.union([z.literal(1), z.literal(2)]),
  prompt: z.string(),
  essay: z.string(),
  word_count: z.number(),
  min_words: z.number(),
  image_path: z.string().nullable(),
  status: z.enum(SUBMISSION_STATUSES),
  created_at: z.string(),
});

const globalStore = globalThis as typeof globalThis & { __mockWriting?: Map<string, WritingSubmission[]> };
function mockSubmissions(): Map<string, WritingSubmission[]> {
  globalStore.__mockWriting ??= new Map();
  return globalStore.__mockWriting;
}

/**
 * Saves the essays with status "pending" and closes the attempt, in one
 * database transaction. Returns false if the attempt isn't the user's open
 * Writing attempt (for example, it was already submitted).
 */
export async function submitWriting(user: AuthUser, attemptId: string, tasks: WritingTaskSubmission[]): Promise<boolean> {
  if (isMockAuthEnabled()) {
    const answers = Object.fromEntries(tasks.map((t) => [`task${t.taskNo}`, t.essay]));
    if (!closeMockAttempt(user, attemptId, "writing", answers)) return false;
    const createdAt = new Date().toISOString();
    mockSubmissions().set(
      attemptId,
      tasks.map((t) => ({ ...t, id: crypto.randomUUID(), attemptId, status: "pending", createdAt })),
    );
    return true;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("submit_writing_attempt", {
    p_attempt_id: attemptId,
    p_tasks: tasks.map((t) => ({
      task_no: t.taskNo,
      prompt: t.prompt,
      essay: t.essay,
      word_count: t.wordCount,
      min_words: t.minWords,
      image_path: t.imagePath ?? null,
    })),
  });
  if (error) throw new Error(`Could not submit essays: ${error.message}`);
  return data === true;
}

/** The user's essays for one attempt, Task 1 first. */
export async function listWritingSubmissions(user: AuthUser, attemptId: string): Promise<WritingSubmission[]> {
  if (isMockAuthEnabled()) {
    return [...(mockSubmissions().get(attemptId) ?? [])].sort((a, b) => a.taskNo - b.taskNo);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("writing_submissions")
    .select("id, attempt_id, task_no, prompt, essay, word_count, min_words, image_path, status, created_at")
    .eq("attempt_id", attemptId)
    .eq("user_id", user.id)
    .order("task_no");
  if (error) throw new Error(`Could not load essays: ${error.message}`);
  return z
    .array(rowSchema)
    .parse(data)
    .map((r) => ({
      id: r.id,
      attemptId: r.attempt_id,
      taskNo: r.task_no,
      prompt: r.prompt,
      essay: r.essay,
      wordCount: r.word_count,
      minWords: r.min_words,
      imagePath: r.image_path ?? undefined,
      status: r.status,
      createdAt: r.created_at,
    }));
}

/** Mock mode only: one essay by id, with the attempt it belongs to. */
export function mockSubmissionById(id: string): WritingSubmission | null {
  for (const list of mockSubmissions().values()) {
    const found = list.find((s) => s.id === id);
    if (found) return found;
  }
  return null;
}

/** Mock mode only: every essay, for the grading sweep. */
export function allMockSubmissions(): WritingSubmission[] {
  return [...mockSubmissions().values()].flat();
}

/** Mock mode only: stand-in for the worker's status update. */
export function setMockSubmissionStatus(id: string, status: WritingSubmission["status"]): void {
  const found = mockSubmissionById(id);
  if (found) found.status = status;
}
