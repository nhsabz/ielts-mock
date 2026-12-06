import { halveSampleRate } from "@/lib/speaking/wav";
import type { OwnKey, ProviderConfig, SttConfig } from "./config";
import { speakingAudioMessages, speakingTranscriptMessages, type SpeakingAnswerInput } from "./prompts/speaking";
import { runWithFallback, type Attempt, type FetchLike } from "./providers";
import { parseSpeakingGrade, speakingBand, type SpeakingGrade } from "./speaking-schema";
import { transcribeWav } from "./stt";

export type SpeakingJob = { kind: "speaking"; id: string; attemptId: string; userId: string; tries: number };

export type SpeakingRecordingInput = {
  id: string;
  partNo: 1 | 2 | 3;
  question: string;
  durationSec: number;
  wav: Uint8Array;
};

export type SpeakingContext = { answers: SpeakingRecordingInput[]; language: "en" | "bn"; ownKey: OwnKey | null };

export type SpeakingGraded = {
  grade: SpeakingGrade;
  /** From the assessed criteria (the model's own overall band is not trusted). */
  band: number;
  provider: string;
  model: string;
  ownKey: boolean;
};

export type SpeakingWorkerDeps = {
  loadSpeakingContext(job: SpeakingJob): Promise<SpeakingContext | null>;
  chainFor(ownKey: OwnKey | null): ProviderConfig[];
  /** Speech-to-text for the fallback; null when not configured. */
  stt: SttConfig | null;
  saveSpeakingResult(job: SpeakingJob, result: SpeakingGraded): Promise<void>;
  markSpeakingFailed(job: SpeakingJob, error: string, lastProvider: string | null): Promise<void>;
  /** Replaceable in tests; defaults to the configured speech-to-text provider. */
  transcribe?: (wav: Uint8Array) => Promise<string>;
  fetchImpl?: FetchLike;
  log?: (line: string) => void;
};

/** Gemini accepts about 20 MB of inline data per request; base64 adds a third, so raw audio stays under this. */
export const MAX_AUDIO_BYTES = 14 * 1024 * 1024;

/** Halves the sample rate of every recording (at most twice) until the total fits. */
export function fitAudio(wavs: Uint8Array[], maxBytes = MAX_AUDIO_BYTES): Uint8Array[] {
  let current = wavs;
  for (let round = 0; round < 2; round++) {
    const total = current.reduce((sum, w) => sum + w.byteLength, 0);
    if (total <= maxBytes) break;
    current = current.map(halveSampleRate);
  }
  return current;
}

function describeAttempts(attempts: Attempt[], extra?: string): string {
  const parts = attempts.map((a) => `${a.provider}: ${a.error}`);
  if (extra) parts.push(extra);
  return (parts.length > 0 ? parts.join(" | ") : "No grading provider is configured.").slice(0, 2000);
}

function promptAnswers(answers: SpeakingRecordingInput[]): SpeakingAnswerInput[] {
  return answers.map(({ id, partNo, question, durationSec }) => ({ id, partNo, question, durationSec }));
}

/**
 * Grades one Speaking test. Models that can listen go first and also assess
 * pronunciation. If none is available or all fail, each answer is turned into
 * text with speech-to-text and graded by the text chain, with pronunciation
 * "not assessed". Never throws: failures are recorded on the job.
 */
export async function gradeSpeakingJob(job: SpeakingJob, deps: SpeakingWorkerDeps): Promise<"done" | "failed"> {
  const log = deps.log ?? (() => {});
  try {
    const context = await deps.loadSpeakingContext(job);
    if (!context || context.answers.length === 0) {
      await deps.markSpeakingFailed(job, "The recordings for this test no longer exist.", null);
      return "failed";
    }
    const chain = deps.chainFor(context.ownKey);
    const answers = promptAnswers(context.answers);
    const attempts: Attempt[] = [];

    const listeners = chain.filter((p) => p.audio);
    if (listeners.length > 0) {
      const wavs = fitAudio(context.answers.map((a) => a.wav));
      const result = await runWithFallback({
        chain: listeners,
        messages: speakingAudioMessages({
          language: context.language,
          answers: answers.map((a, i) => ({ ...a, audioBase64: Buffer.from(wavs[i] ?? new Uint8Array()).toString("base64") })),
        }),
        parse: (text) => {
          const parsed = parseSpeakingGrade(text, true);
          return parsed.ok ? { ok: true, value: parsed.grade } : parsed;
        },
        fetchImpl: deps.fetchImpl,
        log,
      });
      if (result.ok) {
        await deps.saveSpeakingResult(job, {
          grade: result.value,
          band: speakingBand(result.value),
          provider: result.provider,
          model: result.model,
          ownKey: result.ownKey,
        });
        log(`grading: speaking job ${job.id} graded by ${result.provider} (audio)`);
        return "done";
      }
      attempts.push(...result.attempts);
    }

    const stt = deps.stt;
    const transcribe = deps.transcribe ?? (stt ? (wav: Uint8Array) => transcribeWav(stt, wav, deps.fetchImpl) : null);
    if (!transcribe) {
      const last = attempts[attempts.length - 1]?.provider ?? null;
      await deps.markSpeakingFailed(job, describeAttempts(attempts, "speech-to-text: not configured (set STT_API_KEY)"), last);
      return "failed";
    }

    let transcripts: string[];
    try {
      transcripts = [];
      // One at a time: free speech-to-text tiers allow only a few requests per minute.
      for (const answer of context.answers) transcripts.push(await transcribe(answer.wav));
    } catch (error) {
      await deps.markSpeakingFailed(job, describeAttempts(attempts, `speech-to-text: ${(error as Error).message}`), "stt");
      return "failed";
    }

    const result = await runWithFallback({
      chain,
      messages: speakingTranscriptMessages({
        language: context.language,
        answers: answers.map((a, i) => ({ ...a, transcript: transcripts[i] ?? "" })),
      }),
      parse: (text) => {
        const parsed = parseSpeakingGrade(text, false);
        return parsed.ok ? { ok: true, value: parsed.grade } : parsed;
      },
      fetchImpl: deps.fetchImpl,
      log,
    });
    if (!result.ok) {
      const all = [...attempts, ...result.attempts];
      await deps.markSpeakingFailed(job, describeAttempts(all), all[all.length - 1]?.provider ?? null);
      return "failed";
    }
    // The model could not hear the speaker: keep our transcripts and never trust a pronunciation band.
    const grade: SpeakingGrade = {
      ...result.value,
      transcripts: context.answers.map((a, i) => ({ id: a.id, text: transcripts[i] ?? "" })),
      criteria: { ...result.value.criteria, pronunciation: null },
    };
    await deps.saveSpeakingResult(job, {
      grade,
      band: speakingBand(grade),
      provider: `${result.provider} + speech-to-text`,
      model: result.model,
      ownKey: result.ownKey,
    });
    log(`grading: speaking job ${job.id} graded by ${result.provider} (transcripts)`);
    return "done";
  } catch (error) {
    await deps.markSpeakingFailed(job, `Unexpected error: ${(error as Error).message}`.slice(0, 2000), null).catch(() => {});
    return "failed";
  }
}
