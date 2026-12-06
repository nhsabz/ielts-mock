import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { listSampleDecks } from "@/lib/content/samples";
import { VOCAB_LEVELS, VOCAB_TOPICS, deckCardId, type VocabDeck } from "@/lib/content/vocab-schema";
import type { WordMeaningEntry } from "@/lib/vocab/meaning";
import { RATINGS, type CardState, type Rating, type ScheduledCard } from "@/lib/vocab/sm2";
import type { DeckSummary, ReviewState, VocabCard } from "@/lib/vocab/types";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

/**
 * Vocabulary decks, saved words and review progress. Read with the user's
 * session (row-level security); written with the service role, always
 * scoped to the signed-in user.
 */

const CARD_COLUMNS = "id, deck_id, word, part_of_speech, meaning_en, meaning_bn, example";
const REVIEW_COLUMNS = "card_id, ease, interval_days, repetitions, due_on, last_rating";

const cardRowSchema = z.object({
  id: z.string(),
  deck_id: z.string().nullable(),
  word: z.string(),
  part_of_speech: z.string().nullable(),
  meaning_en: z.string(),
  meaning_bn: z.string(),
  example: z.string().nullable(),
});

const reviewRowSchema = z.object({
  card_id: z.string(),
  ease: z.coerce.number(),
  interval_days: z.number(),
  repetitions: z.number(),
  due_on: z.string(),
  last_rating: z.enum(RATINGS),
});

const deckRowSchema = z.object({
  id: z.string(),
  topic: z.enum(VOCAB_TOPICS),
  level: z.enum(VOCAB_LEVELS),
  title: z.string(),
  title_bn: z.string(),
  vocab_cards: z.array(z.object({ count: z.number() })).catch([]),
});

function toCard(row: z.infer<typeof cardRowSchema>): VocabCard {
  return {
    id: row.id,
    deckId: row.deck_id,
    word: row.word,
    partOfSpeech: row.part_of_speech,
    meaningEn: row.meaning_en,
    meaningBn: row.meaning_bn,
    example: row.example,
  };
}

function toReview(row: z.infer<typeof reviewRowSchema>): ReviewState {
  return {
    cardId: row.card_id,
    ease: row.ease,
    intervalDays: row.interval_days,
    repetitions: row.repetitions,
    dueOn: row.due_on,
    lastRating: row.last_rating,
  };
}

// ---- Mock store (Playwright) ----
type OwnCard = VocabCard & { ownerId: string; createdAt: string };
type LogEntry = { userId: string; cardId: string; rating: Rating; reviewedAt: string };
const globalStore = globalThis as typeof globalThis & {
  __mockOwnCards?: Map<string, OwnCard>;
  __mockReviews?: Map<string, ReviewState & { userId: string }>;
  __mockReviewLog?: LogEntry[];
  __mockMeanings?: Map<string, WordMeaningEntry>;
};
function mockOwnCards(): Map<string, OwnCard> {
  globalStore.__mockOwnCards ??= new Map();
  return globalStore.__mockOwnCards;
}
function mockReviews(): Map<string, ReviewState & { userId: string }> {
  globalStore.__mockReviews ??= new Map();
  return globalStore.__mockReviews;
}
function mockLog(): LogEntry[] {
  globalStore.__mockReviewLog ??= [];
  return globalStore.__mockReviewLog;
}
function mockMeanings(): Map<string, WordMeaningEntry> {
  globalStore.__mockMeanings ??= new Map();
  return globalStore.__mockMeanings;
}

function sampleDeckCards(deck: VocabDeck): VocabCard[] {
  return deck.words.map((w) => ({
    id: deckCardId(deck.id, w.word),
    deckId: deck.id,
    word: w.word,
    partOfSpeech: w.partOfSpeech ?? null,
    meaningEn: w.meaningEn,
    meaningBn: w.meaningBn,
    example: w.example ?? null,
  }));
}

function sampleDeckSummary(deck: VocabDeck): DeckSummary {
  return { id: deck.id, topic: deck.topic, level: deck.level, title: deck.title, titleBn: deck.titleBn, cardCount: deck.words.length };
}

// ---- Reads ----

export async function listDecks(): Promise<DeckSummary[]> {
  if (isMockAuthEnabled()) return listSampleDecks().map(sampleDeckSummary);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vocab_decks")
    .select("id, topic, level, title, title_bn, vocab_cards(count)")
    .order("topic")
    .order("level");
  if (error) throw new Error(`Could not load decks: ${error.message}`);
  return z
    .array(deckRowSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      topic: row.topic,
      level: row.level,
      title: row.title,
      titleBn: row.title_bn,
      cardCount: row.vocab_cards[0]?.count ?? 0,
    }));
}

export async function getDeck(id: string): Promise<{ deck: DeckSummary; cards: VocabCard[] } | null> {
  if (isMockAuthEnabled()) {
    const deck = listSampleDecks().find((d) => d.id === id);
    return deck ? { deck: sampleDeckSummary(deck), cards: sampleDeckCards(deck) } : null;
  }
  const supabase = await createSupabaseServerClient();
  const [deckResult, cardsResult] = await Promise.all([
    supabase.from("vocab_decks").select("id, topic, level, title, title_bn, vocab_cards(count)").eq("id", id).maybeSingle(),
    supabase.from("vocab_cards").select(CARD_COLUMNS).eq("deck_id", id).order("position"),
  ]);
  if (deckResult.error) throw new Error(`Could not load deck: ${deckResult.error.message}`);
  if (cardsResult.error) throw new Error(`Could not load cards: ${cardsResult.error.message}`);
  if (!deckResult.data) return null;
  const row = deckRowSchema.parse(deckResult.data);
  const cards = z.array(cardRowSchema).parse(cardsResult.data).map(toCard);
  return {
    deck: { id: row.id, topic: row.topic, level: row.level, title: row.title, titleBn: row.title_bn, cardCount: cards.length },
    cards,
  };
}

/** Card ids of every published deck, by deck. */
export async function listDeckCardIds(): Promise<Map<string, string[]>> {
  const byDeck = new Map<string, string[]>();
  if (isMockAuthEnabled()) {
    for (const deck of listSampleDecks()) byDeck.set(deck.id, sampleDeckCards(deck).map((c) => c.id));
    return byDeck;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("vocab_cards").select("id, deck_id").not("deck_id", "is", null).limit(20_000);
  if (error) throw new Error(`Could not load deck cards: ${error.message}`);
  for (const row of z.array(z.object({ id: z.string(), deck_id: z.string() })).parse(data)) {
    byDeck.set(row.deck_id, [...(byDeck.get(row.deck_id) ?? []), row.id]);
  }
  return byDeck;
}

/** The student's own saved words, newest first. */
export async function listOwnWords(user: AuthUser): Promise<VocabCard[]> {
  if (isMockAuthEnabled()) {
    return [...mockOwnCards().values()]
      .filter((c) => c.ownerId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vocab_cards")
    .select(CARD_COLUMNS)
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Could not load saved words: ${error.message}`);
  return z.array(cardRowSchema).parse(data).map(toCard);
}

/** Cards by id that the user may see (published deck cards and their own words). */
export async function getCards(user: AuthUser, ids: string[]): Promise<VocabCard[]> {
  if (ids.length === 0) return [];
  if (isMockAuthEnabled()) {
    const deckCards = listSampleDecks().flatMap(sampleDeckCards);
    const own = [...mockOwnCards().values()].filter((c) => c.ownerId === user.id);
    const wanted = new Set(ids);
    return [...deckCards, ...own].filter((c) => wanted.has(c.id));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("vocab_cards").select(CARD_COLUMNS).in("id", ids.slice(0, 500));
  if (error) throw new Error(`Could not load cards: ${error.message}`);
  return z.array(cardRowSchema).parse(data).map(toCard);
}

/** The user's review progress for every card they have seen. */
export async function getProgress(user: AuthUser): Promise<Map<string, ReviewState>> {
  let rows: ReviewState[];
  if (isMockAuthEnabled()) {
    rows = [...mockReviews().values()].filter((r) => r.userId === user.id);
  } else {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("vocab_reviews").select(REVIEW_COLUMNS).eq("user_id", user.id).limit(5000);
    if (error) throw new Error(`Could not load card progress: ${error.message}`);
    rows = z.array(reviewRowSchema).parse(data).map(toReview);
  }
  return new Map(rows.map((r) => [r.cardId, r]));
}

/** When the user rated cards since a moment (for XP, streaks and goals). */
export async function listReviewTimes(user: AuthUser, since: string): Promise<string[]> {
  if (isMockAuthEnabled()) {
    return mockLog()
      .filter((l) => l.userId === user.id && l.reviewedAt >= since)
      .map((l) => l.reviewedAt);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vocab_review_log")
    .select("reviewed_at")
    .eq("user_id", user.id)
    .gte("reviewed_at", since)
    .order("reviewed_at")
    .limit(20_000);
  if (error) throw new Error(`Could not load the review log: ${error.message}`);
  return z
    .array(z.object({ reviewed_at: z.string() }))
    .parse(data)
    .map((r) => new Date(r.reviewed_at).toISOString());
}

export async function countWordsSavedSince(user: AuthUser, since: string): Promise<number> {
  if (isMockAuthEnabled()) {
    return [...mockOwnCards().values()].filter((c) => c.ownerId === user.id && c.createdAt >= since).length;
  }
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("vocab_cards")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .gte("created_at", since);
  if (error) throw new Error(`Could not count saved words: ${error.message}`);
  return count ?? 0;
}

// ---- Cached meanings (service role only) ----

const meaningRowSchema = z.object({
  part_of_speech: z.string().nullable(),
  meaning_en: z.string(),
  meaning_bn: z.string(),
  example: z.string().nullable(),
});

export async function getCachedMeaning(word: string): Promise<WordMeaningEntry | null> {
  if (isMockAuthEnabled()) return mockMeanings().get(word) ?? null;
  const { data, error } = await createSupabaseAdminClient()
    .from("word_meanings")
    .select("part_of_speech, meaning_en, meaning_bn, example")
    .eq("word", word)
    .maybeSingle();
  if (error) throw new Error(`Could not read the meaning cache: ${error.message}`);
  if (!data) return null;
  const row = meaningRowSchema.parse(data);
  return { partOfSpeech: row.part_of_speech, meaningEn: row.meaning_en, meaningBn: row.meaning_bn, example: row.example };
}

export async function cacheMeaning(word: string, entry: WordMeaningEntry, provider: string, model: string): Promise<void> {
  if (isMockAuthEnabled()) {
    mockMeanings().set(word, entry);
    return;
  }
  const { error } = await createSupabaseAdminClient().from("word_meanings").upsert({
    word,
    part_of_speech: entry.partOfSpeech,
    meaning_en: entry.meaningEn,
    meaning_bn: entry.meaningBn,
    example: entry.example,
    provider,
    model,
  });
  if (error) throw new Error(`Could not cache the meaning: ${error.message}`);
}

// ---- Writes (service role, scoped to the user) ----

/** Saves a word for the user. Returns null if they already saved it. */
export async function saveOwnWord(user: AuthUser, word: string, entry: WordMeaningEntry, source: string): Promise<VocabCard | null> {
  const card: VocabCard = {
    id: randomUUID(),
    deckId: null,
    word,
    partOfSpeech: entry.partOfSpeech,
    meaningEn: entry.meaningEn,
    meaningBn: entry.meaningBn,
    example: entry.example,
  };
  if (isMockAuthEnabled()) {
    const exists = [...mockOwnCards().values()].some((c) => c.ownerId === user.id && c.word.toLowerCase() === word.toLowerCase());
    if (exists) return null;
    mockOwnCards().set(card.id, { ...card, ownerId: user.id, createdAt: new Date().toISOString() });
    return card;
  }
  const { error } = await createSupabaseAdminClient().from("vocab_cards").insert({
    id: card.id,
    owner_id: user.id,
    word,
    part_of_speech: entry.partOfSpeech,
    meaning_en: entry.meaningEn,
    meaning_bn: entry.meaningBn,
    example: entry.example,
    source: source.slice(0, 500),
  });
  if (error?.code === "23505") return null;
  if (error) throw new Error(`Could not save the word: ${error.message}`);
  return card;
}

export async function deleteOwnWord(user: AuthUser, cardId: string): Promise<boolean> {
  if (isMockAuthEnabled()) {
    const card = mockOwnCards().get(cardId);
    if (!card || card.ownerId !== user.id) return false;
    mockOwnCards().delete(cardId);
    mockReviews().delete(`${user.id}|${cardId}`);
    return true;
  }
  const { error } = await createSupabaseAdminClient().from("vocab_cards").delete().eq("id", cardId).eq("owner_id", user.id);
  return !error;
}

/** Stores a card's new schedule and logs the rating. */
export async function saveReview(user: AuthUser, cardId: string, rating: Rating, next: ScheduledCard): Promise<void> {
  const reviewedAt = new Date().toISOString();
  if (isMockAuthEnabled()) {
    mockReviews().set(`${user.id}|${cardId}`, {
      userId: user.id,
      cardId,
      ease: next.ease,
      intervalDays: next.intervalDays,
      repetitions: next.repetitions,
      dueOn: next.dueOn,
      lastRating: rating,
    });
    mockLog().push({ userId: user.id, cardId, rating, reviewedAt });
    return;
  }
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("vocab_reviews").upsert({
    user_id: user.id,
    card_id: cardId,
    ease: next.ease,
    interval_days: next.intervalDays,
    repetitions: next.repetitions,
    due_on: next.dueOn,
    last_rating: rating,
    reviewed_at: reviewedAt,
  });
  if (error) throw new Error(`Could not save the review: ${error.message}`);
  const log = await admin.from("vocab_review_log").insert({ user_id: user.id, card_id: cardId, rating, reviewed_at: reviewedAt });
  if (log.error) throw new Error(`Could not log the review: ${log.error.message}`);
}

export function stateOf(review: ReviewState | undefined): CardState | undefined {
  return review ? { ease: review.ease, intervalDays: review.intervalDays, repetitions: review.repetitions } : undefined;
}
