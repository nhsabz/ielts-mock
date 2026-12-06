import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import {
  MAX_AUTO_TRIES,
  MIN_SPEECH_SECONDS,
  STUCK_AFTER_MS,
  chainFor,
  dailySpeakingLimit,
  mockChain,
  sttConfig,
} from "@/lib/grading/config";
import { SPEAKING_CRITERIA, speakingGradeSchema, type SpeakingCriterion, type SpeakingGrade } from "@/lib/grading/speaking-schema";
import {
  gradeSpeakingJob,
  type SpeakingContext,
  type SpeakingGraded,
  type SpeakingJob,
  type SpeakingWorkerDeps,
} from "@/lib/grading/speaking-worker";
import { LANGUAGES } from "@/lib/profile/schema";
import { loadOwnKey } from "./api-keys";
import { allMockAttempts, mockAttemptOwner, setMockAttemptBand } from "./attempts";
import type { GradingJobView, JobStatus } from "./grading";
import { getProfile } from "./profiles";
import { downloadRecording, listRecordingsForGrading } from "./speaking";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

/** "Retry grading" stops working after this many tries, to protect the shared quota. */
const MAX_MANUAL_TRIES = 8;

export type SpeakingBands = Record<SpeakingCriterion, number | null>;
export type SpeakingResultView = { band: number; bands: SpeakingBands; grade: SpeakingGrade; provider: string; model: string };
export type SpeakingGrading = { job: GradingJobView | null; result: SpeakingResultView | null };

export type QueueOutcome = "queued" | "exists" | "too_short" | "over_limit";

const jobStatus = z.enum(["queued", "running", "done", "failed"]);

// ---- Mock store (Playwright) ----

type MockJob = SpeakingJob & GradingJobView & { createdAt: number; startedAt: number | null };
const globalStore = globalThis as typeof globalThis & {
  __mockSpeakingJobs?: Map<string, MockJob>;
  __mockSpeakingResults?: Map<string, SpeakingResultView>;
};
function mockJobs(): Map<string, MockJob> {
  globalStore.__mockSpeakingJobs ??= new Map();
  return globalStore.__mockSpeakingJobs;
}
function mockResults(): Map<string, SpeakingResultView> {
  globalStore.__mockSpeakingResults ??= new Map();
  return globalStore.__mockSpeakingResults;
}
function mockJobFor(attemptId: string): MockJob | undefined {
  return [...mockJobs().values()].find((j) => j.attemptId === attemptId);
}

function startOfUtcDay(now = new Date()): Date {
  const day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

// ---- Queueing ----

async function hasJob(attemptId: string): Promise<boolean> {
  if (isMockAuthEnabled()) return Boolean(mockJobFor(attemptId));
  const { count, error } = await createSupabaseAdminClient()
    .from("grading_jobs")
    .select("id", { count: "exact", head: true })
    .eq("attempt_id", attemptId);
  if (error) throw new Error(`Could not load grading jobs: ${error.message}`);
  return (count ?? 0) > 0;
}

async function speakingJobsToday(userId: string): Promise<number> {
  const since = startOfUtcDay();
  if (isMockAuthEnabled()) {
    return [...mockJobs().values()].filter((j) => j.userId === userId && j.createdAt >= since.getTime()).length;
  }
  const { count, error } = await createSupabaseAdminClient()
    .from("grading_jobs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", "speaking")
    .gte("created_at", since.toISOString());
  if (error) throw new Error(`Could not count grading jobs: ${error.message}`);
  return count ?? 0;
}

/**
 * Queues a submitted Speaking test for grading, unless it already has a job,
 * has too little speech, or the user has reached today's limit.
 */
export async function queueSpeakingAttempt(userId: string, attemptId: string): Promise<QueueOutcome> {
  if (await hasJob(attemptId)) return "exists";
  const recordings = await listRecordingsForGrading(attemptId);
  const seconds = recordings.reduce((sum, r) => sum + r.durationSec, 0);
  if (seconds < MIN_SPEECH_SECONDS) return "too_short";
  if ((await speakingJobsToday(userId)) >= dailySpeakingLimit()) return "over_limit";

  if (isMockAuthEnabled()) {
    const id = crypto.randomUUID();
    mockJobs().set(id, {
      kind: "speaking",
      id,
      attemptId,
      userId,
      status: "queued",
      tries: 0,
      provider: null,
      error: null,
      createdAt: Date.now(),
      startedAt: null,
    });
    return "queued";
  }
  const { error } = await createSupabaseAdminClient()
    .from("grading_jobs")
    .upsert({ kind: "speaking", attempt_id: attemptId, user_id: userId }, { onConflict: "attempt_id", ignoreDuplicates: true });
  if (error) throw new Error(`Could not queue grading: ${error.message}`);
  return "queued";
}

/** Puts this user's failed Speaking job back in the queue (or queues it if it has none). */
export async function retrySpeakingGrading(user: AuthUser, attemptId: string): Promise<boolean> {
  if (!(await hasJob(attemptId))) return (await queueSpeakingAttempt(user.id, attemptId)) === "queued";
  if (isMockAuthEnabled()) {
    const job = mockJobFor(attemptId);
    if (!job || job.userId !== user.id || job.status !== "failed" || job.tries >= MAX_MANUAL_TRIES) return false;
    Object.assign(job, { status: "queued", error: null });
    return true;
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("grading_jobs")
    .update({ status: "queued", error: null })
    .eq("attempt_id", attemptId)
    .eq("user_id", user.id)
    .eq("status", "failed")
    .lt("tries", MAX_MANUAL_TRIES)
    .select("id");
  if (error) throw new Error(`Could not retry grading: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}

// ---- Reading results (user's own, through row-level security) ----

const bandsSchema = z.object({
  fluencyCoherence: z.coerce.number(),
  lexicalResource: z.coerce.number(),
  grammaticalRange: z.coerce.number(),
  pronunciation: z.coerce.number().nullable(),
});

/** Job state and result for one Speaking attempt. */
export async function getSpeakingGrading(user: AuthUser, attemptId: string): Promise<SpeakingGrading> {
  if (isMockAuthEnabled()) {
    const job = mockJobFor(attemptId);
    if (!job || job.userId !== user.id) return { job: null, result: null };
    return {
      job: { status: job.status, tries: job.tries, provider: job.provider, error: job.error },
      result: mockResults().get(attemptId) ?? null,
    };
  }
  const supabase = await createSupabaseServerClient();
  const [jobs, results] = await Promise.all([
    supabase.from("grading_jobs").select("status, tries, provider, error").eq("attempt_id", attemptId).maybeSingle(),
    supabase
      .from("grading_results")
      .select("overall_band, bands, feedback, provider, model")
      .eq("attempt_id", attemptId)
      .maybeSingle(),
  ]);
  if (jobs.error) throw new Error(`Could not load grading: ${jobs.error.message}`);
  if (results.error) throw new Error(`Could not load grading results: ${results.error.message}`);

  const jobRow = jobs.data
    ? z.object({ status: jobStatus, tries: z.number(), provider: z.string().nullable(), error: z.string().nullable() }).parse(jobs.data)
    : null;
  let result: SpeakingResultView | null = null;
  if (results.data) {
    const row = z
      .object({ overall_band: z.coerce.number(), bands: bandsSchema, feedback: z.unknown(), provider: z.string(), model: z.string() })
      .parse(results.data);
    const grade = speakingGradeSchema.safeParse(row.feedback);
    if (grade.success) {
      result = { band: row.overall_band, bands: row.bands, grade: grade.data, provider: row.provider, model: row.model };
    }
  }
  return { job: jobRow, result };
}

// ---- Worker (service role) ----

/** Mock mode only: true while a Speaking job is being graded (jobs run one at a time). */
export function mockSpeakingJobRunning(now: number): boolean {
  return [...mockJobs().values()].some((j) => j.status === "running" && j.startedAt !== null && j.startedAt > now - STUCK_AFTER_MS);
}

/** Mock mode only: claims the oldest queued (or stuck) Speaking job. */
export function claimMockSpeakingJob(now: number): SpeakingJob | null {
  const next = [...mockJobs().values()]
    .filter((j) => j.status === "queued" || (j.status === "running" && (j.startedAt ?? 0) <= now - STUCK_AFTER_MS))
    .sort((a, b) => a.createdAt - b.createdAt)[0];
  if (!next) return null;
  Object.assign(next, { status: "running" satisfies JobStatus, startedAt: now, tries: next.tries + 1, error: null });
  return { kind: "speaking", id: next.id, attemptId: next.attemptId, userId: next.userId, tries: next.tries };
}

async function loadSpeakingContext(job: SpeakingJob): Promise<SpeakingContext | null> {
  const recordings = await listRecordingsForGrading(job.attemptId);
  const answers = [];
  for (const r of recordings) {
    const wav = await downloadRecording(r.audioPath);
    if (wav) answers.push({ id: `p${r.partNo}-${r.position}`, partNo: r.partNo, question: r.question, durationSec: r.durationSec, wav });
  }
  if (answers.length === 0) return null;

  let language: "en" | "bn" = "en";
  if (isMockAuthEnabled()) {
    language = (await getProfile(job.userId))?.language ?? "en";
  } else {
    const { data } = await createSupabaseAdminClient().from("profiles").select("language").eq("user_id", job.userId).maybeSingle();
    const parsed = z.object({ language: z.enum(LANGUAGES) }).safeParse(data);
    if (parsed.success) language = parsed.data.language;
  }
  return { answers, language, ownKey: await loadOwnKey(job.userId) };
}

async function saveSpeakingResult(job: SpeakingJob, result: SpeakingGraded): Promise<void> {
  const bands = Object.fromEntries(SPEAKING_CRITERIA.map((c) => [c, result.grade.criteria[c]?.band ?? null])) as SpeakingBands;
  const provider = result.ownKey ? `${result.provider} (own key)` : result.provider;
  if (isMockAuthEnabled()) {
    mockResults().set(job.attemptId, { band: result.band, bands, grade: result.grade, provider, model: result.model });
    const stored = mockJobs().get(job.id);
    if (stored) Object.assign(stored, { status: "done", provider, error: null });
    setMockAttemptBand(job.attemptId, result.band);
    return;
  }
  const admin = createSupabaseAdminClient();
  const saved = await admin.from("grading_results").upsert(
    {
      job_id: job.id,
      attempt_id: job.attemptId,
      user_id: job.userId,
      overall_band: result.band,
      bands,
      feedback: result.grade,
      provider,
      model: result.model,
    },
    { onConflict: "attempt_id" },
  );
  if (saved.error) throw new Error(`Could not save grading result: ${saved.error.message}`);
  await admin
    .from("grading_jobs")
    .update({ status: "done", provider, error: null, finished_at: new Date().toISOString() })
    .eq("id", job.id);
  await admin.from("attempts").update({ band: result.band }).eq("id", job.attemptId);
}

async function markSpeakingFailed(job: SpeakingJob, error: string, lastProvider: string | null): Promise<void> {
  if (isMockAuthEnabled()) {
    const stored = mockJobs().get(job.id);
    if (stored) Object.assign(stored, { status: "failed", error, provider: lastProvider });
    return;
  }
  await createSupabaseAdminClient()
    .from("grading_jobs")
    .update({ status: "failed", error: error.slice(0, 2000), provider: lastProvider, finished_at: new Date().toISOString() })
    .eq("id", job.id);
}

function speakingWorkerDeps(): SpeakingWorkerDeps {
  return {
    loadSpeakingContext,
    chainFor: (ownKey) => (isMockAuthEnabled() ? mockChain() : chainFor(ownKey)),
    stt: isMockAuthEnabled() ? null : sttConfig(),
    saveSpeakingResult,
    markSpeakingFailed,
    // Logs the provider per test; keys and recordings are never logged.
    log: (line) => console.info(line),
  };
}

/** Grades one claimed Speaking job (called by the shared grading worker). */
export function gradeSpeakingNow(job: SpeakingJob) {
  return gradeSpeakingJob(job, speakingWorkerDeps());
}

// ---- Sweep (cron) ----

const SWEEP_LOOKBACK_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Requeues failed Speaking jobs that have automatic tries left, and queues
 * recent submitted Speaking tests that have no job (e.g. held back by yesterday's limit).
 */
export async function sweepSpeakingQueue(): Promise<{ requeued: number; queued: number }> {
  let requeued = 0;
  let waiting: { attemptId: string; userId: string }[] = [];
  const since = Date.now() - SWEEP_LOOKBACK_MS;

  if (isMockAuthEnabled()) {
    for (const job of mockJobs().values()) {
      if (job.status === "failed" && job.tries < MAX_AUTO_TRIES) {
        Object.assign(job, { status: "queued", error: null });
        requeued += 1;
      }
    }
    waiting = allMockAttempts()
      .filter((a) => a.skill === "speaking" && a.submittedAt && Date.parse(a.submittedAt) >= since && !mockJobFor(a.id))
      .map((a) => ({ attemptId: a.id, userId: mockAttemptOwner(a.id) ?? "" }))
      .filter((a) => a.userId);
  } else {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("grading_jobs")
      .update({ status: "queued", error: null })
      .eq("kind", "speaking")
      .eq("status", "failed")
      .lt("tries", MAX_AUTO_TRIES)
      .select("id");
    if (error) throw new Error(`Could not requeue Speaking jobs: ${error.message}`);
    requeued = Array.isArray(data) ? data.length : 0;

    const [attempts, jobs] = await Promise.all([
      admin
        .from("attempts")
        .select("id, user_id")
        .eq("skill", "speaking")
        .not("submitted_at", "is", null)
        .gte("submitted_at", new Date(since).toISOString())
        .is("band", null)
        .limit(200),
      admin.from("grading_jobs").select("attempt_id").eq("kind", "speaking").gte("created_at", new Date(since).toISOString()),
    ]);
    if (attempts.error) throw new Error(`Could not load Speaking tests: ${attempts.error.message}`);
    const queuedIds = new Set(
      z.array(z.object({ attempt_id: z.string().nullable() })).parse(jobs.data ?? []).map((j) => j.attempt_id),
    );
    waiting = z
      .array(z.object({ id: z.string(), user_id: z.string() }))
      .parse(attempts.data)
      .filter((a) => !queuedIds.has(a.id))
      .map((a) => ({ attemptId: a.id, userId: a.user_id }));
  }

  let queued = 0;
  for (const { attemptId, userId } of waiting) {
    if ((await queueSpeakingAttempt(userId, attemptId)) === "queued") queued += 1;
  }
  return { requeued, queued };
}
