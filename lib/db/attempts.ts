import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  ATTEMPT_MODES,
  answersSchema,
  attemptStateSchema,
  type Attempt,
  type AttemptAnswers,
  type AttemptFinal,
  type AttemptState,
  type NewAttempt,
  type StoredResult,
} from "@/lib/attempts/types";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { CONTENT_SKILLS } from "@/lib/content/schema";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

const ATTEMPT_COLUMNS =
  "id, user_id, skill, test_id, mode, timed, duration_min, started_at, submitted_at, answers, state, raw_score, total_questions, band, time_spent_sec, result";

const attemptRowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  skill: z.enum(CONTENT_SKILLS),
  test_id: z.string().nullable(),
  mode: z.enum(ATTEMPT_MODES),
  timed: z.boolean(),
  duration_min: z.number().nullable(),
  started_at: z.string(),
  submitted_at: z.string().nullable(),
  answers: answersSchema.catch({}),
  state: attemptStateSchema.catch({}),
  raw_score: z.number().nullable(),
  total_questions: z.number().nullable(),
  band: z.coerce.number().nullable(),
  time_spent_sec: z.number().nullable(),
  result: z.custom<StoredResult>((value) => value === null || typeof value === "object").nullable(),
});

function toAttempt(row: z.infer<typeof attemptRowSchema>): Attempt {
  return {
    id: row.id,
    userId: row.user_id,
    skill: row.skill,
    testId: row.test_id,
    mode: row.mode,
    timed: row.timed,
    durationMin: row.duration_min,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    answers: row.answers,
    state: row.state,
    rawScore: row.raw_score,
    totalQuestions: row.total_questions,
    band: row.band,
    timeSpentSec: row.time_spent_sec,
    result: row.result,
  };
}

// In-memory store used only with mock auth (Playwright).
const globalStore = globalThis as typeof globalThis & { __mockAttempts?: Map<string, Attempt> };
function mockAttempts(): Map<string, Attempt> {
  globalStore.__mockAttempts ??= new Map();
  return globalStore.__mockAttempts;
}

function secondsSince(startedAt: string, now: Date): number {
  return Math.max(0, Math.round((now.getTime() - Date.parse(startedAt)) / 1000));
}

export async function createAttempt(user: AuthUser, input: NewAttempt): Promise<string> {
  if (isMockAuthEnabled()) {
    const id = randomUUID();
    mockAttempts().set(id, {
      id,
      userId: user.id,
      ...input,
      startedAt: new Date().toISOString(),
      submittedAt: null,
      answers: {},
      state: {},
      rawScore: null,
      totalQuestions: null,
      band: null,
      timeSpentSec: null,
      result: null,
    });
    return id;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("attempts")
    .insert({
      skill: input.skill,
      test_id: input.testId,
      mode: input.mode,
      timed: input.timed,
      duration_min: input.durationMin,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Could not start attempt: ${error.message}`);
  return z.object({ id: z.string() }).parse(data).id;
}

/** The user's own attempt, or null. */
export async function getOwnAttempt(user: AuthUser, id: string): Promise<Attempt | null> {
  if (!z.uuid().safeParse(id).success) return null;
  if (isMockAuthEnabled()) {
    const attempt = mockAttempts().get(id);
    return attempt && attempt.userId === user.id ? attempt : null;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("attempts").select(ATTEMPT_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load attempt: ${error.message}`);
  return data ? toAttempt(attemptRowSchema.parse(data)) : null;
}

/** The user's attempts for one skill, newest first. */
export async function listOwnAttempts(user: AuthUser, skill: Attempt["skill"]): Promise<Attempt[]> {
  if (isMockAuthEnabled()) {
    return [...mockAttempts().values()]
      .filter((a) => a.userId === user.id && a.skill === skill)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("skill", skill)
    .order("started_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Could not load attempts: ${error.message}`);
  return z.array(attemptRowSchema).parse(data).map(toAttempt);
}

/** Autosave. Returns false if the attempt is not the user's or is already submitted. */
export async function saveAttemptProgress(
  user: AuthUser,
  id: string,
  answers: AttemptAnswers,
  state: AttemptState,
): Promise<boolean> {
  if (isMockAuthEnabled()) {
    const attempt = mockAttempts().get(id);
    if (!attempt || attempt.userId !== user.id || attempt.submittedAt) return false;
    mockAttempts().set(id, { ...attempt, answers, state });
    return true;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("attempts")
    .update({ answers, state })
    .eq("id", id)
    .is("submitted_at", null)
    .select("id");
  return !error && Array.isArray(data) && data.length === 1;
}

/**
 * Submits an attempt with its server-computed score. Uses the service role
 * because users can't write scores; the update is limited to this user's own
 * open attempt. Returns false if that attempt doesn't exist or is already submitted.
 */
export async function finalizeAttempt(user: AuthUser, attempt: Attempt, final: AttemptFinal): Promise<boolean> {
  const now = new Date();
  const timeSpentSec = secondsSince(attempt.startedAt, now);

  if (isMockAuthEnabled()) {
    const current = mockAttempts().get(attempt.id);
    if (!current || current.userId !== user.id || current.submittedAt) return false;
    mockAttempts().set(attempt.id, {
      ...current,
      answers: final.answers,
      state: final.state ?? current.state,
      submittedAt: now.toISOString(),
      rawScore: final.rawScore,
      totalQuestions: final.totalQuestions,
      band: final.band,
      result: final.result,
      timeSpentSec,
    });
    return true;
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("attempts")
    .update({
      answers: final.answers,
      ...(final.state ? { state: final.state } : {}),
      submitted_at: now.toISOString(),
      raw_score: final.rawScore,
      total_questions: final.totalQuestions,
      band: final.band,
      result: final.result,
      time_spent_sec: timeSpentSec,
    })
    .eq("id", attempt.id)
    .eq("user_id", user.id)
    .is("submitted_at", null)
    .select("id");
  if (error) throw new Error(`Could not submit attempt: ${error.message}`);
  return Array.isArray(data) && data.length === 1;
}

/**
 * Mock-mode stand-in for public.submit_writing_attempt's attempt update.
 * Returns false unless it is the user's own open attempt.
 */
export function closeMockAttempt(user: AuthUser, id: string, skill: Attempt["skill"], answers: AttemptAnswers): boolean {
  const current = mockAttempts().get(id);
  if (!current || current.userId !== user.id || current.skill !== skill || current.submittedAt) return false;
  const now = new Date();
  mockAttempts().set(id, {
    ...current,
    answers,
    submittedAt: now.toISOString(),
    timeSpentSec: secondsSince(current.startedAt, now),
  });
  return true;
}

/** Mock mode only: the owner of an attempt, for the grading worker. */
export function mockAttemptOwner(id: string): string | null {
  return mockAttempts().get(id)?.userId ?? null;
}

/** Mock mode only: every attempt, for the Speaking grading sweep. */
export function allMockAttempts(): Attempt[] {
  return [...mockAttempts().values()];
}

/** Mock mode only: stand-in for the worker writing the graded band. */
export function setMockAttemptBand(id: string, band: number | null): void {
  const current = mockAttempts().get(id);
  if (current) mockAttempts().set(id, { ...current, band });
}

/** The user's submitted attempts in every skill, newest first (for reports and the dashboard). */
export async function listSubmittedAttempts(user: AuthUser, limit = 1000): Promise<Attempt[]> {
  if (isMockAuthEnabled()) {
    return [...mockAttempts().values()]
      .filter((a) => a.userId === user.id && a.submittedAt)
      .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""))
      .slice(0, limit);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("user_id", user.id)
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load results: ${error.message}`);
  return z.array(attemptRowSchema).parse(data).map(toAttempt);
}
