"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { requireUser } from "@/lib/auth/require-user";
import { loadOwnKey } from "@/lib/db/api-keys";
import {
  cacheMeaning,
  countWordsSavedSince,
  deleteOwnWord,
  getCachedMeaning,
  getCards,
  getProgress,
  saveOwnWord,
  saveReview,
  stateOf,
} from "@/lib/db/vocab";
import { chainFor, dailyWordLimit, mockChain } from "@/lib/grading/config";
import { homeDate } from "@/lib/reports/summary";
import { generateMeaning, type WordMeaningEntry } from "@/lib/vocab/meaning";
import { NEW_CARD, RATINGS, schedule } from "@/lib/vocab/sm2";
import type { SaveWordError, VocabCard } from "@/lib/vocab/types";
import { savableWord } from "@/lib/vocab/words";

export type SaveWordResult = { ok: true; card: VocabCard } | { ok: false; error: SaveWordError; limit?: number };

const saveSchema = z.object({
  word: z.string().max(200),
  context: z.string().max(1000).nullable(),
  source: z.string().max(200),
});

/** The cached meaning, or a new one from the AI chain (then cached for everyone). */
async function meaningFor(userId: string, word: string, context: string | null): Promise<WordMeaningEntry | null | "failed"> {
  const cached = await getCachedMeaning(word);
  if (cached) return cached;
  const chain = isMockAuthEnabled() ? mockChain() : chainFor(await loadOwnKey(userId));
  if (chain.length === 0) return "failed";
  const result = await generateMeaning(word, context, chain, { log: (line) => console.info(line.replace("grading:", "word meaning:")) });
  if (!result.ok) return "failed";
  if (result.value === null) return null;
  console.info(`word meaning: "${word}" written by ${result.provider} (${result.model})`);
  await cacheMeaning(word, result.value, result.provider, result.model);
  return result.value;
}

/** Saves a selected word to My words, with an English and Bangla meaning. */
export async function saveWord(input: unknown): Promise<SaveWordResult> {
  const { user } = await requireUser();
  const parsed = saveSchema.safeParse(input);
  const word = parsed.success ? savableWord(parsed.data.word) : null;
  if (!parsed.success || !word) return { ok: false, error: "invalid" };

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const limit = dailyWordLimit();
  if ((await countWordsSavedSince(user, since.toISOString())) >= limit) return { ok: false, error: "limit", limit };

  try {
    const meaning = await meaningFor(user.id, word, parsed.data.context);
    if (meaning === "failed") return { ok: false, error: "failed" };
    if (meaning === null) return { ok: false, error: "not_found" };
    const card = await saveOwnWord(user, word, meaning, parsed.data.source || "saved word");
    if (!card) return { ok: false, error: "exists" };
    revalidatePath("/vocabulary");
    return { ok: true, card };
  } catch (error) {
    console.error(`word meaning: saving "${word}" failed: ${(error as Error).message}`);
    return { ok: false, error: "failed" };
  }
}

const rateSchema = z.object({ cardId: z.string().min(1).max(200), rating: z.enum(RATINGS) });

/** Rates a flashcard. The next due date is worked out here, from the stored progress. */
export async function rateCard(input: unknown): Promise<{ ok: boolean; dueOn?: string }> {
  const { user } = await requireUser();
  const parsed = rateSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { cardId, rating } = parsed.data;
  try {
    const [cards, progress] = await Promise.all([getCards(user, [cardId]), getProgress(user)]);
    if (cards.length === 0) return { ok: false };
    const next = schedule(stateOf(progress.get(cardId)) ?? NEW_CARD, rating, homeDate(Date.now()));
    await saveReview(user, cardId, rating, next);
    return { ok: true, dueOn: next.dueOn };
  } catch (error) {
    console.error(`vocabulary: rating failed: ${(error as Error).message}`);
    return { ok: false };
  }
}

/** Removes one of the student's own saved words. */
export async function removeWord(formData: FormData): Promise<void> {
  const { user } = await requireUser();
  const cardId = z.uuid().safeParse(formData.get("cardId"));
  if (cardId.success) await deleteOwnWord(user, cardId.data);
  revalidatePath("/vocabulary");
}
