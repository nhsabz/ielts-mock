import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { deckCardRows, importDeck, loadContentDir, type DeckImportClient, type ImportFs } from "@/lib/content/import";
import { deckCardId, vocabDeckSchema } from "@/lib/content/vocab-schema";
import { parseMeaningReply } from "@/lib/vocab/meaning";
import { buildQueue, deckStats, dueCount } from "@/lib/vocab/queue";
import { NEW_CARD, schedule, type CardState } from "@/lib/vocab/sm2";
import type { ReviewState, VocabCard } from "@/lib/vocab/types";
import { contextSentence, savableWord } from "@/lib/vocab/words";

const DECKS = path.join(process.cwd(), "content", "samples", "vocabulary");
const deckFiles = () => readdirSync(DECKS).filter((f) => f.endsWith(".json"));
const readDeck = (file: string) => JSON.parse(readFileSync(path.join(DECKS, file), "utf8")) as Record<string, unknown>;

describe("sample vocabulary decks", () => {
  it("has exactly 2 committed decks, both original samples", () => {
    expect(deckFiles()).toHaveLength(2);
    for (const file of deckFiles()) {
      const deck = vocabDeckSchema.parse(readDeck(file));
      expect(deck.source).toBe("original sample");
      expect(`${deck.id}.json`).toBe(file);
    }
  });

  it("rejects a word that appears twice and a missing Bangla meaning", () => {
    const deck = readDeck(deckFiles()[0] ?? "") as { words: Record<string, unknown>[] };
    const duplicate = structuredClone(deck);
    duplicate.words.push({ ...duplicate.words[0], word: String(duplicate.words[0]?.word).toUpperCase() });
    expect(vocabDeckSchema.safeParse(duplicate).success).toBe(false);
    const noBangla = structuredClone(deck);
    delete noBangla.words[0]?.meaningBn;
    expect(vocabDeckSchema.safeParse(noBangla).success).toBe(false);
  });
});

describe("deck import", () => {
  it("loads decks next to tests and gives cards stable ids", async () => {
    const files: Record<string, string> = {
      "/c/vocabulary/a.json": JSON.stringify(readDeck("education-b2.json")),
      "/c/vocabulary/b.json": JSON.stringify(readDeck("education-b2.json")),
    };
    const fs: ImportFs = {
      listJsonFiles: async () => Object.keys(files),
      readText: async (f) => files[f] ?? "",
      readBytes: async () => new Uint8Array(),
      exists: async () => true,
    };
    const { decks, problems } = await loadContentDir("/c", fs);
    expect(decks).toHaveLength(1);
    expect(problems[0]?.problems.join()).toMatch(/deck id "education-b2" is also used/);

    const rows = deckCardRows(decks[0]!.deck);
    expect(rows[0]).toMatchObject({ id: "education-b2/curriculum", deck_id: "education-b2", position: 0 });
    expect(deckCardId("d", "Rote learning!")).toBe("d/rote-learning");
  });

  it("upserts the deck and cards, then removes words no longer in the file", async () => {
    const calls: string[] = [];
    const ok = { error: null };
    const client = {
      from: (table: string) => ({
        upsert: (values: unknown) => {
          calls.push(`${table}:upsert:${Array.isArray(values) ? values.length : 1}`);
          return Promise.resolve(ok);
        },
        delete: () => ({
          eq: (_c: string, deckId: string) => ({
            not: (_col: string, _op: string, list: string) => {
              calls.push(`${table}:delete:${deckId}:${list.startsWith('("education-b2/curriculum"')}`);
              return Promise.resolve(ok);
            },
          }),
        }),
      }),
    } as unknown as DeckImportClient;
    const deck = vocabDeckSchema.parse(readDeck("education-b2.json"));
    await importDeck({ file: "x.json", deck }, client);
    expect(calls).toEqual(["vocab_decks:upsert:1", `vocab_cards:upsert:${deck.words.length}`, "vocab_cards:delete:education-b2:true"]);
  });
});

describe("SM-2 schedule", () => {
  const today = "2026-12-06";

  it("brings a forgotten card back today and lowers its ease", () => {
    const next = schedule({ ease: 2.5, intervalDays: 10, repetitions: 3 }, "again", today);
    expect(next).toEqual({ ease: 2.18, intervalDays: 0, repetitions: 0, dueOn: today });
  });

  it("follows the 1 day, 6 days, then interval × ease steps for Good", () => {
    let state: CardState = NEW_CARD;
    const intervals: number[] = [];
    for (let i = 0; i < 4; i++) {
      const next = schedule(state, "good", today);
      intervals.push(next.intervalDays);
      state = next;
    }
    expect(intervals).toEqual([1, 6, 15, 38]);
    expect(schedule(NEW_CARD, "good", today).dueOn).toBe("2026-12-07");
  });

  it("makes Easy longer and Hard shorter, keeping ease between 1.3 and 5", () => {
    const state = { ease: 2.5, intervalDays: 10, repetitions: 3 };
    expect(schedule(state, "easy", today).intervalDays).toBeGreaterThan(schedule(state, "good", today).intervalDays);
    expect(schedule(state, "hard", today).intervalDays).toBe(12);
    expect(schedule({ ease: 1.3, intervalDays: 1, repetitions: 0 }, "again", today).ease).toBe(1.3);
    expect(schedule({ ease: 5, intervalDays: 1, repetitions: 1 }, "easy", today).ease).toBe(5);
  });
});

describe("saving words", () => {
  it("accepts a word or a short phrase, lower-cased, without punctuation", () => {
    expect(savableWord("  Curriculum, ")).toBe("curriculum");
    expect(savableWord("carbon   Footprint")).toBe("carbon footprint");
    expect(savableWord("well-being")).toBe("well-being");
    expect(savableWord("one two three four")).toBeNull();
    expect(savableWord("1990")).toBeNull();
    expect(savableWord("")).toBeNull();
  });

  it("finds the sentence the word was used in", () => {
    const text = "Bees are vital. Many farms depend on pollination by bees! Cities help too.";
    expect(contextSentence(text, "pollination")).toBe("Many farms depend on pollination by bees!");
    expect(contextSentence(text, "zebra")).toBeNull();
  });

  it("parses the AI meaning, including fenced JSON and 'not a word'", () => {
    const reply = '```json\n{"word":"vital","partOfSpeech":"adjective","meaningEn":"very important","meaningBn":"অত্যন্ত গুরুত্বপূর্ণ","example":"Water is vital."}\n```';
    expect(parseMeaningReply(reply)).toEqual({
      ok: true,
      value: { partOfSpeech: "adjective", meaningEn: "very important", meaningBn: "অত্যন্ত গুরুত্বপূর্ণ", example: "Water is vital." },
    });
    expect(parseMeaningReply('{"word":null}')).toEqual({ ok: true, value: null });
    expect(parseMeaningReply('{"word":"x","meaningEn":"y"}').ok).toBe(false);
    expect(parseMeaningReply("not json").ok).toBe(false);
  });
});

describe("review queue", () => {
  const card = (id: string): VocabCard => ({ id, deckId: "d", word: id, partOfSpeech: null, meaningEn: "m", meaningBn: "ম", example: null });
  const review = (cardId: string, dueOn: string): ReviewState => ({ cardId, ease: 2.5, intervalDays: 1, repetitions: 1, dueOn, lastRating: "good" });
  const today = "2026-12-06";

  it("puts due cards first (most overdue first), then a few new ones", () => {
    const cards = ["a", "b", "c", "d", "e"].map(card);
    const progress = new Map([
      ["a", review("a", "2026-12-06")],
      ["b", review("b", "2026-12-01")],
      ["c", review("c", "2026-12-09")],
    ]);
    expect(buildQueue(cards, progress, today, 1).map((c) => c.id)).toEqual(["b", "a", "d"]);
    expect(deckStats(["a", "b", "c", "d"], progress, today)).toEqual({ total: 4, started: 3, due: 2 });
    expect(dueCount(progress, today)).toBe(2);
  });
});
