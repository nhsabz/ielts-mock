import "server-only";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { diagnosticSetSchema, isDiagnosticJson, type DiagnosticSet } from "./diagnostic-schema";
import { isVocabDeckJson, vocabDeckSchema, type VocabDeck } from "./vocab-schema";
import { contentTestSchema, type ContentSkill, type ContentTest } from "./schema";

/**
 * The committed sample tests, read from disk. Used instead of Supabase when
 * mock auth is on (Playwright), so e2e tests need no database.
 */

export const SAMPLES_DIR = path.join(process.cwd(), "content", "samples");

type Sample = { test: ContentTest; dir: string };

const store = globalThis as typeof globalThis & {
  __samples?: Map<string, Sample>;
  __sampleDiagnostics?: DiagnosticSet[];
  __sampleDecks?: VocabDeck[];
};

function loadSamples(): Map<string, Sample> {
  if (store.__samples) return store.__samples;
  const samples = new Map<string, Sample>();
  const diagnostics: DiagnosticSet[] = [];
  const decks: VocabDeck[] = [];
  const files = readdirSync(SAMPLES_DIR, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".json"));
  for (const file of files) {
    const fullPath = path.join(SAMPLES_DIR, file);
    const json: unknown = JSON.parse(readFileSync(fullPath, "utf8"));
    if (isDiagnosticJson(json)) {
      diagnostics.push(diagnosticSetSchema.parse(json));
      continue;
    }
    if (isVocabDeckJson(json)) {
      decks.push(vocabDeckSchema.parse(json));
      continue;
    }
    const test = contentTestSchema.parse(json);
    samples.set(test.id, { test, dir: path.dirname(fullPath) });
  }
  store.__samples = samples;
  store.__sampleDiagnostics = diagnostics.sort((a, b) => a.id.localeCompare(b.id));
  store.__sampleDecks = decks.sort((a, b) => a.id.localeCompare(b.id));
  return samples;
}

/** The committed diagnostic sets (published only). */
export function listSampleDiagnosticSets(): DiagnosticSet[] {
  loadSamples();
  return (store.__sampleDiagnostics ?? []).filter((s) => s.published);
}

/** The committed vocabulary decks (published only). */
export function listSampleDecks(): VocabDeck[] {
  loadSamples();
  return (store.__sampleDecks ?? []).filter((d) => d.published);
}

export function listSampleTests(skill: ContentSkill): ContentTest[] {
  return [...loadSamples().values()]
    .map((s) => s.test)
    .filter((t) => t.skill === skill && t.published)
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getSampleTest(id: string): ContentTest | null {
  return loadSamples().get(id)?.test ?? null;
}

/** Absolute path of a sample's media file, or null if it would leave the sample's folder. */
export function sampleMediaFile(testId: string, relativePath: string): string | null {
  const sample = loadSamples().get(testId);
  if (!sample) return null;
  const resolved = path.resolve(sample.dir, relativePath);
  return resolved.startsWith(sample.dir + path.sep) ? resolved : null;
}

export function sampleMediaUrl(testId: string, relativePath: string): string {
  return `/api/sample-media/${encodeURIComponent(testId)}/${relativePath.split("/").map(encodeURIComponent).join("/")}`;
}
