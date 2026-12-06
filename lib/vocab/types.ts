import type { VocabLevel, VocabTopic } from "@/lib/content/vocab-schema";
import type { Rating } from "./sm2";

export type VocabCard = {
  id: string;
  /** null for a student's own saved word. */
  deckId: string | null;
  word: string;
  partOfSpeech: string | null;
  meaningEn: string;
  meaningBn: string;
  example: string | null;
};

export type DeckSummary = {
  id: string;
  topic: VocabTopic;
  level: VocabLevel;
  title: string;
  titleBn: string;
  cardCount: number;
};

export type ReviewState = {
  cardId: string;
  ease: number;
  intervalDays: number;
  repetitions: number;
  dueOn: string;
  lastRating: Rating;
};

export type SaveWordError = "invalid" | "exists" | "limit" | "not_found" | "failed";
