import "server-only";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { sampleMediaFile } from "@/lib/content/samples";
import { CONTENT_BUCKET } from "@/lib/content/storage-paths";
import { writingBand } from "@/lib/grading/bands";
import {
  MAX_AUTO_TRIES,
  MIN_GRADABLE_WORDS,
  STUCK_AFTER_MS,
  chainFor,
  dailyEssayLimit,
  mockChain,
} from "@/lib/grading/config";
import { describeSvg, type WritingPromptInput } from "@/lib/grading/prompts/writing";
import { CRITERIA, writingGradeSchema, type Criterion, type WritingGrade } from "@/lib/grading/schema";
import {
  runWorker,
  type GradedResult,
  type GradingJob,
  type JobContext,
  type WorkerDeps,
  type WritingJob,
} from "@/lib/grading/worker";
import { LANGUAGES, TEST_TYPES } from "@/lib/profile/schema";
import { loadOwnKey } from "./api-keys";
import { mockAttemptOwner, setMockAttemptBand } from "./attempts";
import { getProfile } from "./profiles";
import {
  claimMockSpeakingJob,
  gradeSpeakingNow,
  mockSpeakingJobRunning,
  sweepSpeakingQueue,
} from "./speaking-grading";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";
import { USER_UPLOADS_BUCKET, mockUploadBytes } from "./uploads";
import { allMockSubmissions, mockSubmissionById, setMockSubmissionStatus } from "./writing";

export const JOB_STATUSES = ["queued", "running", "done", "failed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Manual "Retry grading" stops working after this many tries, to protect the shared quota. */
const MAX_MANUAL_TRIES = 8;

export type GradingJobView = { status: JobStatus; tries: number; provider: string | null; error: string | null };
export type GradingResultView = {
  band: number;
  bands: Record<Criterion, number>;
  grade: WritingGrade;
  provider: string;
  model: string;
};
export type SubmissionGrading = { job: GradingJobView | null; result: GradingResultView | null };

// ---- Mock store (Playwright) ----

type MockJob = WritingJob & GradingJobView & { createdAt: number; startedAt: number | null };
type MockResult = GradingResultView & { jobId: string; userId: string };
const globalStore = globalThis as typeof globalThis & {
  __mockGradingJobs?: Map<string, MockJob>;
  __mockGradingResults?: Map<string, MockResult>;
};
function mockJobs(): Map<string, MockJob> {
  globalStore.__mockGradingJobs ??= new Map();
  return globalStore.__mockGradingJobs;
}
function mockResults(): Map<string, MockResult> {
  globalStore.__mockGradingResults ??= new Map();
  return globalStore.__mockGradingResults;
}
function mockJobFor(submissionId: string): MockJob | undefined {
  return [...mockJobs().values()].find((j) => j.submissionId === submissionId);
}

function startOfUtcDay(now = new Date()): Date {
  const day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

// ---- Queueing ----

type Gradable = { id: string; userId: string; wordCount: number };

async function jobsTodayFor(userId: string): Promise<number> {
  const since = startOfUtcDay();
  if (isMockAuthEnabled()) {
    return [...mockJobs().values()].filter((j) => j.userId === userId && j.createdAt >= since.getTime()).length;
  }
  const admin = createSupabaseAdminClient();
  const { count, error } = await admin
    .from("grading_jobs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", "writing")
    .gte("created_at", since.toISOString());
  if (error) throw new Error(`Could not count grading jobs: ${error.message}`);
  return count ?? 0;
}

/** Creates jobs for essays that have none, within the user's daily limit. Returns how many were queued and held back. */
async function queueEssays(userId: string, essays: Gradable[]): Promise<{ queued: number; overLimit: number }> {
  const gradable = essays.filter((e) => e.wordCount >= MIN_GRADABLE_WORDS);
  if (gradable.length === 0) return { queued: 0, overLimit: 0 };

  let existing: Set<string>;
  if (isMockAuthEnabled()) {
    existing = new Set(gradable.filter((e) => mockJobFor(e.id)).map((e) => e.id));
  } else {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("grading_jobs")
      .select("submission_id")
      .in("submission_id", gradable.map((e) => e.id));
    if (error) throw new Error(`Could not load grading jobs: ${error.message}`);
    existing = new Set(z.array(z.object({ submission_id: z.string() })).parse(data).map((r) => r.submission_id));
  }
  const missing = gradable.filter((e) => !existing.has(e.id));
  if (missing.length === 0) return { queued: 0, overLimit: 0 };

  const room = Math.max(0, dailyEssayLimit() - (await jobsTodayFor(userId)));
  const toQueue = missing.slice(0, room);
  if (toQueue.length > 0) {
    if (isMockAuthEnabled()) {
      for (const essay of toQueue) {
        const id = crypto.randomUUID();
        mockJobs().set(id, {
          id,
          submissionId: essay.id,
          userId,
          status: "queued",
          tries: 0,
          provider: null,
          error: null,
          createdAt: Date.now(),
          startedAt: null,
        });
      }
    } else {
      const admin = createSupabaseAdminClient();
      const { error } = await admin
        .from("grading_jobs")
        .upsert(toQueue.map((e) => ({ submission_id: e.id, user_id: userId })), {
          onConflict: "submission_id",
          ignoreDuplicates: true,
        });
      if (error) throw new Error(`Could not queue grading: ${error.message}`);
    }
  }
  return { queued: toQueue.length, overLimit: missing.length - toQueue.length };
}

const submissionKeyRow = z.object({ id: z.string(), user_id: z.string(), word_count: z.number() });

/** Queues the essays of a just-submitted Writing attempt. */
export async function ensureJobsForAttempt(user: AuthUser, attemptId: string): Promise<{ queued: number; overLimit: number }> {
  if (isMockAuthEnabled()) {
    const essays = allMockSubmissions()
      .filter((s) => s.attemptId === attemptId && mockAttemptOwner(attemptId) === user.id)
      .map((s) => ({ id: s.id, userId: user.id, wordCount: s.wordCount }));
    return queueEssays(user.id, essays);
  }
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("writing_submissions")
    .select("id, user_id, word_count")
    .eq("attempt_id", attemptId)
    .eq("user_id", user.id);
  if (error) throw new Error(`Could not load essays: ${error.message}`);
  const essays = z.array(submissionKeyRow).parse(data).map((r) => ({ id: r.id, userId: r.user_id, wordCount: r.word_count }));
  return queueEssays(user.id, essays);
}

/** Puts this user's failed jobs for these essays back in the queue. Returns how many. */
export async function retryGrading(user: AuthUser, submissionIds: string[]): Promise<number> {
  if (submissionIds.length === 0) return 0;
  if (isMockAuthEnabled()) {
    let count = 0;
    for (const id of submissionIds) {
      const job = mockJobFor(id);
      if (job && job.userId === user.id && job.status === "failed" && job.tries < MAX_MANUAL_TRIES) {
        Object.assign(job, { status: "queued", error: null });
        setMockSubmissionStatus(id, "pending");
        count += 1;
      }
    }
    return count;
  }
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("grading_jobs")
    .update({ status: "queued", error: null })
    .in("submission_id", submissionIds)
    .eq("user_id", user.id)
    .eq("status", "failed")
    .lt("tries", MAX_MANUAL_TRIES)
    .select("submission_id");
  if (error) throw new Error(`Could not retry grading: ${error.message}`);
  const retried = z.array(z.object({ submission_id: z.string() })).parse(data).map((r) => r.submission_id);
  if (retried.length > 0) {
    await admin.from("writing_submissions").update({ status: "pending" }).in("id", retried).eq("user_id", user.id);
  }
  return retried.length;
}

// ---- Reading results (user's own, through row-level security) ----

const jobRow = z.object({
  submission_id: z.string(),
  status: z.enum(JOB_STATUSES),
  tries: z.number(),
  provider: z.string().nullable(),
  error: z.string().nullable(),
});
const bandsSchema = z.object({
  taskResponse: z.coerce.number(),
  coherenceCohesion: z.coerce.number(),
  lexicalResource: z.coerce.number(),
  grammaticalRange: z.coerce.number(),
}) satisfies z.ZodType<Record<Criterion, number>>;
const resultRow = z.object({
  submission_id: z.string(),
  overall_band: z.coerce.number(),
  bands: bandsSchema,
  feedback: z.unknown(),
  provider: z.string(),
  model: z.string(),
});

/** Job state and result for each essay id. Missing ids have no job yet. */
export async function listGrading(user: AuthUser, submissionIds: string[]): Promise<Map<string, SubmissionGrading>> {
  const out = new Map<string, SubmissionGrading>();
  if (submissionIds.length === 0) return out;

  if (isMockAuthEnabled()) {
    for (const id of submissionIds) {
      const job = mockJobFor(id);
      if (!job || job.userId !== user.id) continue;
      const result = mockResults().get(id) ?? null;
      out.set(id, {
        job: { status: job.status, tries: job.tries, provider: job.provider, error: job.error },
        result: result ? { band: result.band, bands: result.bands, grade: result.grade, provider: result.provider, model: result.model } : null,
      });
    }
    return out;
  }

  const supabase = await createSupabaseServerClient();
  const [jobs, results] = await Promise.all([
    supabase.from("grading_jobs").select("submission_id, status, tries, provider, error").in("submission_id", submissionIds),
    supabase
      .from("grading_results")
      .select("submission_id, overall_band, bands, feedback, provider, model")
      .in("submission_id", submissionIds),
  ]);
  if (jobs.error) throw new Error(`Could not load grading: ${jobs.error.message}`);
  if (results.error) throw new Error(`Could not load grading results: ${results.error.message}`);

  for (const row of z.array(jobRow).parse(jobs.data)) {
    out.set(row.submission_id, {
      job: { status: row.status, tries: row.tries, provider: row.provider, error: row.error },
      result: null,
    });
  }
  for (const row of z.array(resultRow).parse(results.data)) {
    const grade = writingGradeSchema.safeParse(row.feedback);
    const entry = out.get(row.submission_id);
    if (!grade.success || !entry) continue;
    entry.result = { band: row.overall_band, bands: row.bands, grade: grade.data, provider: row.provider, model: row.model };
  }
  return out;
}

// ---- Worker (service role) ----

const claimedRow = z.object({
  id: z.string(),
  kind: z.enum(["writing", "speaking"]),
  submission_id: z.string().nullable(),
  attempt_id: z.string().nullable(),
  user_id: z.string(),
  tries: z.number(),
});

async function claimNextJob(): Promise<GradingJob | null> {
  if (isMockAuthEnabled()) {
    const now = Date.now();
    const jobs = [...mockJobs().values()];
    const busy = jobs.some((j) => j.status === "running" && j.startedAt !== null && j.startedAt > now - STUCK_AFTER_MS);
    if (busy || mockSpeakingJobRunning(now)) return null;
    const next = jobs
      .filter((j) => j.status === "queued" || (j.status === "running" && (j.startedAt ?? 0) <= now - STUCK_AFTER_MS))
      .sort((a, b) => a.createdAt - b.createdAt)[0];
    if (!next) return claimMockSpeakingJob(now);
    Object.assign(next, { status: "running", startedAt: now, tries: next.tries + 1, error: null });
    setMockSubmissionStatus(next.submissionId, "grading");
    return { id: next.id, submissionId: next.submissionId, userId: next.userId, tries: next.tries };
  }
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("claim_grading_job", { p_stuck_after: `${STUCK_AFTER_MS / 1000} seconds` });
  if (error) throw new Error(`Could not claim a grading job: ${error.message}`);
  const row = z.array(claimedRow).parse(data)[0];
  if (!row) return null;
  if (row.kind === "speaking" && row.attempt_id) {
    return { kind: "speaking", id: row.id, attemptId: row.attempt_id, userId: row.user_id, tries: row.tries };
  }
  if (!row.submission_id) throw new Error(`Grading job ${row.id} has no essay`);
  await admin.from("writing_submissions").update({ status: "grading" }).eq("id", row.submission_id);
  return { id: row.id, submissionId: row.submission_id, userId: row.user_id, tries: row.tries };
}

const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

/** Reads a chart stored as "<bucket>/<path>": SVG becomes text, other images a data: URL. */
async function loadChart(imagePath: string): Promise<Pick<WritingPromptInput, "imageDataUrl" | "imageDescription">> {
  const slash = imagePath.indexOf("/");
  if (slash < 0) return {};
  const bucket = imagePath.slice(0, slash);
  const objectPath = imagePath.slice(slash + 1);
  const ext = objectPath.split(".").pop()?.toLowerCase() ?? "";

  let bytes: Uint8Array | null = null;
  if (isMockAuthEnabled()) {
    if (bucket === USER_UPLOADS_BUCKET) {
      bytes = mockUploadBytes(objectPath)?.bytes ?? null;
    } else if (bucket === CONTENT_BUCKET) {
      const [testId, ...rest] = objectPath.split("/");
      const file = sampleMediaFile(testId ?? "", rest.join("/"));
      bytes = file ? new Uint8Array(await readFile(file)) : null;
    }
  } else if (bucket === USER_UPLOADS_BUCKET || bucket === CONTENT_BUCKET) {
    const { data } = await createSupabaseAdminClient().storage.from(bucket).download(objectPath);
    bytes = data ? new Uint8Array(await data.arrayBuffer()) : null;
  }
  if (!bytes) return {};
  if (ext === "svg") return { imageDescription: describeSvg(new TextDecoder().decode(bytes)) };
  const type = IMAGE_TYPES[ext];
  return type ? { imageDataUrl: `data:${type};base64,${Buffer.from(bytes).toString("base64")}` } : {};
}

const contextRow = z.object({
  task_no: z.union([z.literal(1), z.literal(2)]),
  prompt: z.string(),
  essay: z.string(),
  word_count: z.number(),
  min_words: z.number(),
  image_path: z.string().nullable(),
});
const profileRow = z.object({ language: z.enum(LANGUAGES), test_type: z.enum(TEST_TYPES) });

async function loadContext(job: WritingJob): Promise<JobContext | null> {
  let essay: z.infer<typeof contextRow> | null = null;
  let profile: z.infer<typeof profileRow> | null = null;
  if (isMockAuthEnabled()) {
    const s = mockSubmissionById(job.submissionId);
    const p = await getProfile(job.userId);
    essay = s
      ? { task_no: s.taskNo, prompt: s.prompt, essay: s.essay, word_count: s.wordCount, min_words: s.minWords, image_path: s.imagePath ?? null }
      : null;
    profile = p ? { language: p.language, test_type: p.testType } : null;
  } else {
    const admin = createSupabaseAdminClient();
    const [s, p] = await Promise.all([
      admin
        .from("writing_submissions")
        .select("task_no, prompt, essay, word_count, min_words, image_path")
        .eq("id", job.submissionId)
        .maybeSingle(),
      admin.from("profiles").select("language, test_type").eq("user_id", job.userId).maybeSingle(),
    ]);
    essay = s.data ? contextRow.parse(s.data) : null;
    profile = p.data ? profileRow.parse(p.data) : null;
  }
  if (!essay) return null;

  const chart = essay.task_no === 1 && essay.image_path ? await loadChart(essay.image_path) : {};
  return {
    input: {
      taskNo: essay.task_no,
      testType: profile?.test_type ?? "academic",
      prompt: essay.prompt,
      essay: essay.essay,
      wordCount: essay.word_count,
      minWords: essay.min_words,
      language: profile?.language ?? "en",
      ...chart,
    },
    ownKey: await loadOwnKey(job.userId),
  };
}

const attemptEssayRow = z.object({ id: z.string(), task_no: z.number(), word_count: z.number(), attempt_id: z.string() });

/**
 * Once every gradable essay of the attempt has a band, stores the Writing band
 * on the attempt (Task 2 counts double). Essays too short to grade count as 0.
 */
async function updateAttemptBand(submissionId: string): Promise<void> {
  if (isMockAuthEnabled()) {
    const essay = mockSubmissionById(submissionId);
    if (!essay) return;
    const siblings = allMockSubmissions().filter((s) => s.attemptId === essay.attemptId);
    const bands = siblings.map((s) => ({
      taskNo: s.taskNo,
      band: s.wordCount < MIN_GRADABLE_WORDS ? 0 : (mockResults().get(s.id)?.band ?? null),
    }));
    const band = combinedBand(bands);
    if (band !== undefined) setMockAttemptBand(essay.attemptId, band);
    return;
  }
  const admin = createSupabaseAdminClient();
  const { data: one } = await admin.from("writing_submissions").select("attempt_id").eq("id", submissionId).maybeSingle();
  const attemptId = one ? z.object({ attempt_id: z.string() }).parse(one).attempt_id : null;
  if (!attemptId) return;
  const { data: rows } = await admin.from("writing_submissions").select("id, task_no, word_count, attempt_id").eq("attempt_id", attemptId);
  const essays = z.array(attemptEssayRow).parse(rows ?? []);
  const { data: results } = await admin
    .from("grading_results")
    .select("submission_id, overall_band")
    .in("submission_id", essays.map((e) => e.id));
  const byId = new Map(
    z.array(z.object({ submission_id: z.string(), overall_band: z.coerce.number() })).parse(results ?? []).map((r) => [r.submission_id, r.overall_band]),
  );
  const band = combinedBand(
    essays.map((e) => ({ taskNo: e.task_no, band: e.word_count < MIN_GRADABLE_WORDS ? 0 : (byId.get(e.id) ?? null) })),
  );
  if (band !== undefined) await admin.from("attempts").update({ band }).eq("id", attemptId);
}

/** undefined while any essay is still waiting for its band. */
function combinedBand(essays: { taskNo: number; band: number | null }[]): number | null | undefined {
  if (essays.length === 0 || essays.some((e) => e.band === null)) return undefined;
  const task1 = essays.find((e) => e.taskNo === 1)?.band ?? null;
  const task2 = essays.find((e) => e.taskNo === 2)?.band ?? null;
  return writingBand(task1, task2);
}

async function saveResult(job: WritingJob, result: GradedResult): Promise<void> {
  const bands = Object.fromEntries(CRITERIA.map((c) => [c, result.grade.criteria[c].band])) as Record<Criterion, number>;
  const provider = result.ownKey ? `${result.provider} (own key)` : result.provider;
  if (isMockAuthEnabled()) {
    mockResults().set(job.submissionId, {
      jobId: job.id,
      userId: job.userId,
      band: result.band,
      bands,
      grade: result.grade,
      provider,
      model: result.model,
    });
    const stored = mockJobs().get(job.id);
    if (stored) Object.assign(stored, { status: "done", provider, error: null });
    setMockSubmissionStatus(job.submissionId, "graded");
    await updateAttemptBand(job.submissionId);
    return;
  }
  const admin = createSupabaseAdminClient();
  const saved = await admin.from("grading_results").upsert(
    {
      job_id: job.id,
      submission_id: job.submissionId,
      user_id: job.userId,
      overall_band: result.band,
      bands,
      feedback: result.grade,
      provider,
      model: result.model,
    },
    { onConflict: "submission_id" },
  );
  if (saved.error) throw new Error(`Could not save grading result: ${saved.error.message}`);
  const now = new Date().toISOString();
  await admin.from("grading_jobs").update({ status: "done", provider, error: null, finished_at: now }).eq("id", job.id);
  await admin.from("writing_submissions").update({ status: "graded" }).eq("id", job.submissionId);
  await updateAttemptBand(job.submissionId);
}

async function markFailed(job: WritingJob, error: string, lastProvider: string | null): Promise<void> {
  if (isMockAuthEnabled()) {
    const stored = mockJobs().get(job.id);
    if (stored) Object.assign(stored, { status: "failed", error, provider: lastProvider });
    setMockSubmissionStatus(job.submissionId, "failed");
    return;
  }
  const admin = createSupabaseAdminClient();
  await admin
    .from("grading_jobs")
    .update({ status: "failed", error: error.slice(0, 2000), provider: lastProvider, finished_at: new Date().toISOString() })
    .eq("id", job.id);
  await admin.from("writing_submissions").update({ status: "failed" }).eq("id", job.submissionId);
}

export function gradingWorkerDeps(): WorkerDeps {
  return {
    claimNextJob,
    loadContext,
    chainFor: (ownKey) => (isMockAuthEnabled() ? mockChain() : chainFor(ownKey)),
    saveResult,
    markFailed,
    gradeSpeaking: gradeSpeakingNow,
    // Logs the provider per essay; keys and essays are never logged.
    log: (line) => console.info(line),
  };
}

/** Grades queued essays now. Safe to call from after() and the cron sweep: claims are serialised in the database. */
export async function runGradingWorker(options?: { maxJobs?: number; deadlineMs?: number }) {
  return runWorker(gradingWorkerDeps(), options);
}

// ---- Sweep (cron) ----

const pendingRow = z.object({ id: z.string(), user_id: z.string(), word_count: z.number() });

/**
 * Requeues failed jobs that still have automatic tries left, and queues essays
 * that have no job yet (for example, held back by yesterday's daily limit).
 */
export async function sweepGradingQueue(): Promise<{ requeued: number; queued: number }> {
  let requeued = 0;
  let pending: Gradable[] = [];

  if (isMockAuthEnabled()) {
    for (const job of mockJobs().values()) {
      if (job.status === "failed" && job.tries < MAX_AUTO_TRIES) {
        Object.assign(job, { status: "queued", error: null });
        setMockSubmissionStatus(job.submissionId, "pending");
        requeued += 1;
      }
    }
    pending = allMockSubmissions()
      .filter((s) => s.status === "pending" && !mockJobFor(s.id))
      .map((s) => ({ id: s.id, userId: mockAttemptOwner(s.attemptId) ?? "", wordCount: s.wordCount }))
      .filter((s) => s.userId);
  } else {
    const admin = createSupabaseAdminClient();
    const { data: retried, error } = await admin
      .from("grading_jobs")
      .update({ status: "queued", error: null })
      .eq("kind", "writing")
      .eq("status", "failed")
      .lt("tries", MAX_AUTO_TRIES)
      .select("submission_id");
    if (error) throw new Error(`Could not requeue grading jobs: ${error.message}`);
    const ids = z.array(z.object({ submission_id: z.string() })).parse(retried).map((r) => r.submission_id);
    if (ids.length > 0) await admin.from("writing_submissions").update({ status: "pending" }).in("id", ids);
    requeued = ids.length;

    const { data, error: pendingError } = await admin
      .from("writing_submissions")
      .select("id, user_id, word_count")
      .eq("status", "pending")
      .gte("word_count", MIN_GRADABLE_WORDS)
      .order("created_at")
      .limit(200);
    if (pendingError) throw new Error(`Could not load pending essays: ${pendingError.message}`);
    pending = z.array(pendingRow).parse(data).map((r) => ({ id: r.id, userId: r.user_id, wordCount: r.word_count }));
  }

  let queued = 0;
  const byUser = Map.groupBy(pending, (e) => e.userId);
  for (const [userId, essays] of byUser) {
    queued += (await queueEssays(userId, essays)).queued;
  }
  const speaking = await sweepSpeakingQueue();
  return { requeued: requeued + speaking.requeued, queued: queued + speaking.queued };
}
