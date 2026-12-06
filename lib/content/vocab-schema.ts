import { z } from "zod";

/**
 * A vocabulary deck: words on one IELTS topic at one level. Files live in a
 * "vocabulary" folder next to the tests and carry "kind": "vocabulary" so the
 * importer can tell them apart.
 */

export const VOCAB_TOPICS = [
  "education",
  "environment",
  "technology",
  "health",
  "work",
  "cities",
  "media",
  "crime",
  "travel",
  "science",
  "society",
  "family",
  "general",
] as const;
export const VOCAB_LEVELS = ["B1", "B2", "C1"] as const;

export type VocabTopic = (typeof VOCAB_TOPICS)[number];
export type VocabLevel = (typeof VOCAB_LEVELS)[number];

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes, e.g. education-b2");

export const vocabWordSchema = z.object({
  word: z.string().trim().min(1).max(60),
  partOfSpeech: z.string().trim().min(1).max(30).optional(),
  meaningEn: z.string().trim().min(1).max(300),
  meaningBn: z.string().trim().min(1).max(400),
  example: z.string().trim().min(1).max(300).optional(),
});

export type VocabWord = z.infer<typeof vocabWordSchema>;

export const vocabDeckSchema = z
  .object({
    kind: z.literal("vocabulary"),
    id: slug,
    topic: z.enum(VOCAB_TOPICS),
    level: z.enum(VOCAB_LEVELS),
    title: z.string().min(1).max(120),
    titleBn: z.string().min(1).max(200),
    source: z.string().min(1).max(500),
    published: z.boolean().default(true),
    words: z.array(vocabWordSchema).min(5).max(80),
  })
  .superRefine((deck, ctx) => {
    const seen = new Set<string>();
    deck.words.forEach((w, i) => {
      const key = w.word.toLowerCase();
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["words", i, "word"], message: `"${w.word}" is in the deck twice` });
      seen.add(key);
    });
  });

export type VocabDeck = z.infer<typeof vocabDeckSchema>;

export function isVocabDeckJson(json: unknown): boolean {
  return typeof json === "object" && json !== null && (json as { kind?: unknown }).kind === "vocabulary";
}

/** Stable id of a deck card, so review progress survives a re-import. */
export function deckCardId(deckId: string, word: string): string {
  const key = word
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${deckId}/${key || "word"}`;
}
