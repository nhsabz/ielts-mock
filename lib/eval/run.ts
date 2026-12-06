import { taskBand } from "../grading/bands.ts";
import type { ProviderConfig } from "../grading/config.ts";
import { writingMessages, type WritingPromptInput } from "../grading/prompts/writing.ts";
import { ProviderError, type ChatMessage } from "../grading/providers.ts";
import { parseWritingGrade } from "../grading/schema.ts";
import { countWords } from "../writing/word-count.ts";
import type { EvalEssay } from "./schema.ts";

/** How one provider did on one essay. */
export type EssayOutcome = {
  id: string;
  examinerBand: number;
  /** The app's band (four criteria averaged and rounded), or null if grading failed. */
  band: number | null;
  absError: number | null;
  /** Replies received, and how many of them were not valid JSON in the grade's shape. */
  replies: number;
  invalidReplies: number;
  /** Time spent waiting for replies, without rate-limit pauses. */
  ms: number;
  failure: string | null;
};

export type EvalDeps = {
  call: (provider: ProviderConfig, messages: ChatMessage[]) => Promise<string>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  /** Pause after HTTP 429 before trying the same essay again. */
  rateLimitWaitMs: number;
};

/** The same retry rule as the app: one more try after an invalid reply. */
const MAX_REPLIES = 2;
/** Free tiers often answer 429 for a short while; wait and retry this many times. */
const MAX_RATE_LIMIT_WAITS = 2;

/** The prompt input the app would build for this essay (English feedback, no image). */
export function promptInput(essay: EvalEssay): WritingPromptInput {
  return {
    taskNo: essay.taskNo,
    testType: essay.testType,
    prompt: essay.prompt,
    essay: essay.essay,
    wordCount: countWords(essay.essay),
    minWords: essay.taskNo === 1 ? 150 : 250,
    language: "en",
    ...(essay.imageDescription ? { imageDescription: essay.imageDescription } : {}),
  };
}

/** Grades one essay with one provider, exactly as the app's grading worker would. */
export async function gradeEssay(provider: ProviderConfig, essay: EvalEssay, deps: EvalDeps): Promise<EssayOutcome> {
  const messages = writingMessages(promptInput(essay));
  let replies = 0;
  let invalidReplies = 0;
  let rateLimitWaits = 0;
  let ms = 0;
  let band: number | null = null;
  let failure: string | null = null;

  while (band === null && failure === null) {
    const started = deps.now();
    let text: string;
    try {
      text = await deps.call(provider, messages);
    } catch (error) {
      ms += deps.now() - started;
      const kind = error instanceof ProviderError ? error.kind : "network";
      if (kind === "rate_limit" && rateLimitWaits < MAX_RATE_LIMIT_WAITS) {
        rateLimitWaits += 1;
        await deps.sleep(deps.rateLimitWaitMs);
        continue;
      }
      failure = `${kind}: ${(error as Error).message}`.slice(0, 300);
      break;
    }
    ms += deps.now() - started;
    replies += 1;
    const parsed = parseWritingGrade(text);
    if (parsed.ok) {
      band = taskBand(parsed.grade);
    } else {
      invalidReplies += 1;
      if (replies >= MAX_REPLIES) failure = `invalid output: ${parsed.error}`.slice(0, 300);
    }
  }

  return {
    id: essay.id,
    examinerBand: essay.examinerBand,
    band,
    absError: band === null ? null : Math.abs(band - essay.examinerBand),
    replies,
    invalidReplies,
    ms,
    failure,
  };
}

/** Grades every essay with one provider, one at a time, pausing between requests to respect free-tier limits. */
export async function gradeAll(
  provider: ProviderConfig,
  essays: EvalEssay[],
  deps: EvalDeps & { pauseMs: number; onEssay?: (outcome: EssayOutcome, index: number) => void },
): Promise<EssayOutcome[]> {
  const outcomes: EssayOutcome[] = [];
  for (const [index, essay] of essays.entries()) {
    if (index > 0 && deps.pauseMs > 0) await deps.sleep(deps.pauseMs);
    const outcome = await gradeEssay(provider, essay, deps);
    outcomes.push(outcome);
    deps.onEssay?.(outcome, index);
  }
  return outcomes;
}
