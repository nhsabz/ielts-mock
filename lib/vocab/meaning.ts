import { z } from "zod";
import type { ProviderConfig } from "@/lib/grading/config";
import { wordMeaningMessages } from "@/lib/grading/prompts/word-meaning";
import { runWithFallback, type FallbackResult, type FetchLike } from "@/lib/grading/providers";

/** An AI-written dictionary entry, cached per word in word_meanings. */
export type WordMeaningEntry = {
  partOfSpeech: string | null;
  meaningEn: string;
  meaningBn: string;
  example: string | null;
};

const replySchema = z.union([
  z.object({ word: z.null() }),
  z.object({
    word: z.string().min(1).max(60),
    partOfSpeech: z.string().trim().max(30).nullish(),
    meaningEn: z.string().trim().min(1).max(300),
    meaningBn: z.string().trim().min(1).max(400),
    example: z.string().trim().max(300).nullish(),
  }),
]);

function jsonText(text: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  return (fenced?.[1] ?? text).trim();
}

/** null value: the model says it isn't a real word. */
export function parseMeaningReply(text: string): { ok: true; value: WordMeaningEntry | null } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(jsonText(text));
  } catch {
    return { ok: false, error: "reply is not valid JSON" };
  }
  const parsed = replySchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  }
  const reply = parsed.data;
  if (reply.word === null) return { ok: true, value: null };
  return {
    ok: true,
    value: {
      partOfSpeech: reply.partOfSpeech || null,
      meaningEn: reply.meaningEn,
      meaningBn: reply.meaningBn,
      example: reply.example || null,
    },
  };
}

/** Word meanings are wanted while the student waits, so each provider gets a short timeout. */
export const MEANING_TIMEOUT_MS = 20_000;

export function generateMeaning(
  word: string,
  context: string | null,
  chain: ProviderConfig[],
  options: { fetchImpl?: FetchLike; log?: (line: string) => void } = {},
): Promise<FallbackResult<WordMeaningEntry | null>> {
  return runWithFallback({
    chain: chain.map((p) => ({ ...p, timeoutMs: Math.min(p.timeoutMs, MEANING_TIMEOUT_MS) })),
    messages: wordMeaningMessages(word, context),
    parse: parseMeaningReply,
    ...options,
  });
}
