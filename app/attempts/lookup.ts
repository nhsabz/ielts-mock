"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { lookupWordFrom } from "@/lib/reading/highlights";

export type WordMeaning = {
  word: string;
  phonetic?: string;
  meanings: { partOfSpeech: string; definition: string }[];
};

const dictionarySchema = z.array(
  z.object({
    word: z.string(),
    phonetic: z.string().optional(),
    meanings: z.array(
      z.object({
        partOfSpeech: z.string(),
        definitions: z.array(z.object({ definition: z.string() })),
      }),
    ),
  }),
);

/**
 * English meaning of one word, for Practice mode. Uses the free
 * dictionaryapi.dev service; only the word itself is sent.
 */
export async function lookupWord(selection: string): Promise<WordMeaning | null> {
  await requireUser();
  const word = typeof selection === "string" ? lookupWordFrom(selection) : null;
  if (!word) return null;

  if (isMockAuthEnabled()) {
    return { word, meanings: [{ partOfSpeech: "test", definition: `Sample meaning of "${word}" (test mode).` }] };
  }

  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const parsed = dictionarySchema.safeParse(await response.json());
    if (!parsed.success || parsed.data.length === 0) return null;
    const [entry] = parsed.data;
    const meanings = parsed.data
      .flatMap((e) => e.meanings)
      .flatMap((m) => m.definitions.slice(0, 2).map((d) => ({ partOfSpeech: m.partOfSpeech, definition: d.definition })))
      .slice(0, 4);
    return { word: entry.word, phonetic: entry.phonetic, meanings };
  } catch {
    return null;
  }
}
