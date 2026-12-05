import { taskBand } from "./bands";
import type { OwnKey, ProviderConfig } from "./config";
import { textOnlyWritingMessages, writingMessages, type WritingPromptInput } from "./prompts/writing";
import { runWithFallback, type Attempt, type FetchLike } from "./providers";
import { parseWritingGrade, type WritingGrade } from "./schema";

export type GradingJob = { id: string; submissionId: string; userId: string; tries: number };

export type JobContext = { input: WritingPromptInput; ownKey: OwnKey | null };

export type GradedResult = {
  grade: WritingGrade;
  /** Task band from the four criteria (the model's own overall band is not trusted). */
  band: number;
  provider: string;
  model: string;
  ownKey: boolean;
};

/** Everything the worker needs from the outside world, so it can be tested with fakes. */
export type WorkerDeps = {
  claimNextJob(): Promise<GradingJob | null>;
  loadContext(job: GradingJob): Promise<JobContext | null>;
  chainFor(ownKey: OwnKey | null): ProviderConfig[];
  saveResult(job: GradingJob, result: GradedResult): Promise<void>;
  markFailed(job: GradingJob, error: string, lastProvider: string | null): Promise<void>;
  fetchImpl?: FetchLike;
  log?: (line: string) => void;
};

export type JobOutcome = "idle" | "done" | "failed";

function describeAttempts(attempts: Attempt[]): string {
  if (attempts.length === 0) return "No grading provider is configured.";
  return attempts.map((a) => `${a.provider}: ${a.error}`).join(" | ").slice(0, 2000);
}

/** Claims and grades one job. Never throws: failures are recorded on the job. */
export async function processNextJob(deps: WorkerDeps): Promise<JobOutcome> {
  const log = deps.log ?? (() => {});
  const job = await deps.claimNextJob();
  if (!job) return "idle";

  try {
    const context = await deps.loadContext(job);
    if (!context) {
      await deps.markFailed(job, "The essay for this job no longer exists.", null);
      return "failed";
    }
    const result = await runWithFallback({
      chain: deps.chainFor(context.ownKey),
      messages: writingMessages(context.input),
      textOnlyMessages: textOnlyWritingMessages(context.input),
      parse: (text) => {
        const parsed = parseWritingGrade(text);
        return parsed.ok ? { ok: true, value: parsed.grade } : parsed;
      },
      fetchImpl: deps.fetchImpl,
      log,
    });
    if (!result.ok) {
      const last = result.attempts[result.attempts.length - 1]?.provider ?? null;
      await deps.markFailed(job, describeAttempts(result.attempts), last);
      log(`grading: job ${job.id} failed on every provider`);
      return "failed";
    }
    await deps.saveResult(job, {
      grade: result.value,
      band: taskBand(result.value),
      provider: result.provider,
      model: result.model,
      ownKey: result.ownKey,
    });
    log(`grading: job ${job.id} graded by ${result.provider}`);
    return "done";
  } catch (error) {
    await deps.markFailed(job, `Unexpected error: ${(error as Error).message}`.slice(0, 2000), null).catch(() => {});
    return "failed";
  }
}

/** Grades queued jobs one after another until the queue is empty, maxJobs is reached or time runs out. */
export async function runWorker(
  deps: WorkerDeps,
  { maxJobs = 5, deadlineMs = 50_000, now = Date.now }: { maxJobs?: number; deadlineMs?: number; now?: () => number } = {},
): Promise<{ processed: number; outcomes: JobOutcome[] }> {
  const stopAt = now() + deadlineMs;
  const outcomes: JobOutcome[] = [];
  while (outcomes.length < maxJobs && now() < stopAt) {
    const outcome = await processNextJob(deps);
    if (outcome === "idle") break;
    outcomes.push(outcome);
  }
  return { processed: outcomes.length, outcomes };
}
