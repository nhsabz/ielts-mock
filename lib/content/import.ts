import path from "node:path";
import { diagnosticSetSchema, isDiagnosticJson, type DiagnosticSet } from "./diagnostic-schema.ts";
import { deckCardId, isVocabDeckJson, vocabDeckSchema, type VocabDeck } from "./vocab-schema.ts";
import { contentTestSchema, mediaPathsOf, type ContentQuestionGroup, type ContentTest } from "./schema.ts";
import { CONTENT_BUCKET, storagePathFor } from "./storage-paths.ts";

export { CONTENT_BUCKET, storagePathFor };

/**
 * Core of scripts/import-content.ts, kept free of Next.js and env access so it
 * can be unit-tested with a fake Supabase client.
 */

/** The small part of the Supabase client the import needs. */
type Result = PromiseLike<{ error: { message: string } | null }>;

export type ImportClient = {
  rpc(fn: "import_test", args: { payload: ImportPayload }): Result;
  from(table: "test_parts"): {
    update(values: { model_answer: string | null }): {
      eq(column: "test_id", value: string): { eq(column: "part_no", value: number): Result };
    };
  };
  storage: {
    from(bucket: string): {
      upload(
        objectPath: string,
        body: Uint8Array,
        options: { upsert: boolean; contentType: string },
      ): PromiseLike<{ error: { message: string } | null }>;
    };
  };
};

export type ImportFs = {
  listJsonFiles(rootDir: string): Promise<string[]>;
  readText(filePath: string): Promise<string>;
  readBytes(filePath: string): Promise<Uint8Array>;
  exists(filePath: string): Promise<boolean>;
};

type GroupPayload = {
  position: number;
  type: string;
  instructions: string;
  word_limit: unknown;
  options: unknown;
  choose: number | null;
  image_path: string | null;
  context: string | null;
  questions: { number: number; text: string; options: unknown; answers: string[] }[];
};

type PartPayload = {
  part_no: number;
  title: string | null;
  passage_text: string | null;
  audio_path: string | null;
  transcript: string | null;
  prompt: string | null;
  image_path: string | null;
  min_words: number | null;
  content: unknown;
  groups: GroupPayload[];
};

export type ImportPayload = {
  test: {
    id: string;
    skill: string;
    type: string;
    title: string;
    difficulty: string;
    source: string;
    duration_min: number;
    published: boolean;
  };
  parts: PartPayload[];
};

const EMPTY_PART = {
  title: null,
  passage_text: null,
  audio_path: null,
  transcript: null,
  prompt: null,
  image_path: null,
  min_words: null,
  content: null,
  groups: [],
} satisfies Omit<PartPayload, "part_no">;

function groupPayload(testId: string, group: ContentQuestionGroup, position: number): GroupPayload {
  return {
    position,
    type: group.type,
    instructions: group.instructions,
    word_limit: group.wordLimit ?? null,
    options: group.options ?? null,
    choose: group.choose ?? null,
    image_path: group.image ? storagePathFor(testId, group.image) : null,
    context: group.context ?? null,
    questions: group.questions.map((q) => ({
      number: q.number,
      text: q.text,
      options: q.options ?? null,
      answers: q.answers,
    })),
  };
}

/** Maps a validated content file to the JSON the import_test database function expects. */
export function toImportPayload(test: ContentTest): ImportPayload {
  const media = (relative: string | undefined) => (relative ? storagePathFor(test.id, relative) : null);
  const groups = (list: ContentQuestionGroup[]) => list.map((g, i) => groupPayload(test.id, g, i + 1));

  let parts: PartPayload[];
  switch (test.skill) {
    case "reading":
      parts = test.passages.map((p, i) => ({
        ...EMPTY_PART,
        part_no: i + 1,
        title: p.title,
        passage_text: p.text,
        groups: groups(p.groups),
      }));
      break;
    case "listening":
      parts = test.parts.map((p, i) => ({
        ...EMPTY_PART,
        part_no: i + 1,
        audio_path: media(p.audio),
        transcript: p.transcript ?? null,
        groups: groups(p.groups),
      }));
      break;
    case "writing":
      parts = [
        {
          ...EMPTY_PART,
          part_no: 1,
          prompt: test.task1.prompt,
          image_path: media(test.task1.image),
          min_words: test.task1.minWords,
        },
        { ...EMPTY_PART, part_no: 2, prompt: test.task2.prompt, min_words: test.task2.minWords },
      ];
      break;
    case "speaking":
      parts = [
        { ...EMPTY_PART, part_no: 1, content: test.part1 },
        { ...EMPTY_PART, part_no: 2, content: test.part2 },
        { ...EMPTY_PART, part_no: 3, content: test.part3 },
      ];
      break;
  }

  return {
    test: {
      id: test.id,
      skill: test.skill,
      type: test.type,
      title: test.title,
      difficulty: test.difficulty,
      source: test.source,
      duration_min: test.durationMin,
      published: test.published,
    },
    parts,
  };
}

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
};

export function contentTypeFor(filePath: string): string {
  return CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

export type LoadedTest = { file: string; test: ContentTest };
export type LoadedDiagnostic = { file: string; set: DiagnosticSet };
export type LoadedDeck = { file: string; deck: VocabDeck };
export type FileProblem = { file: string; problems: string[] };

function issuesOf(error: { issues: { path: PropertyKey[]; message: string }[] }): string[] {
  return error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`);
}

/** Reads and validates every JSON file under rootDir, including that its media files exist. */
export async function loadContentDir(
  rootDir: string,
  fs: ImportFs,
): Promise<{ tests: LoadedTest[]; diagnostics: LoadedDiagnostic[]; decks: LoadedDeck[]; problems: FileProblem[] }> {
  const files = (await fs.listJsonFiles(rootDir)).sort();
  const tests: LoadedTest[] = [];
  const diagnostics: LoadedDiagnostic[] = [];
  const decks: LoadedDeck[] = [];
  const problems: FileProblem[] = [];
  const seenIds = new Map<string, string>();

  for (const file of files) {
    let json: unknown;
    try {
      json = JSON.parse(await fs.readText(file));
    } catch (error) {
      problems.push({ file, problems: [`Not valid JSON: ${(error as Error).message}`] });
      continue;
    }

    if (isDiagnosticJson(json)) {
      const set = diagnosticSetSchema.safeParse(json);
      if (set.success) diagnostics.push({ file, set: set.data });
      else problems.push({ file, problems: issuesOf(set.error) });
      continue;
    }

    if (isVocabDeckJson(json)) {
      const deck = vocabDeckSchema.safeParse(json);
      if (!deck.success) problems.push({ file, problems: issuesOf(deck.error) });
      else if (seenIds.has(`deck:${deck.data.id}`)) {
        problems.push({ file, problems: [`deck id "${deck.data.id}" is also used by ${seenIds.get(`deck:${deck.data.id}`)}`] });
      } else {
        seenIds.set(`deck:${deck.data.id}`, file);
        decks.push({ file, deck: deck.data });
      }
      continue;
    }

    const parsed = contentTestSchema.safeParse(json);
    if (!parsed.success) {
      problems.push({ file, problems: issuesOf(parsed.error) });
      continue;
    }

    const test = parsed.data;
    const fileProblems: string[] = [];
    const previous = seenIds.get(test.id);
    if (previous) {
      fileProblems.push(`id "${test.id}" is also used by ${previous}`);
    }
    for (const media of mediaPathsOf(test)) {
      if (!(await fs.exists(path.join(path.dirname(file), media)))) {
        fileProblems.push(`media file not found: ${media}`);
      }
    }

    if (fileProblems.length > 0) {
      problems.push({ file, problems: fileProblems });
    } else {
      seenIds.set(test.id, file);
      tests.push({ file, test });
    }
  }

  problems.push(...diagnosticProblems(diagnostics, tests));
  return { tests, diagnostics, decks, problems: problems.sort((a, b) => a.file.localeCompare(b.file)) };
}

/** A diagnostic set must point at Reading and Listening tests imported alongside it. */
function diagnosticProblems(diagnostics: LoadedDiagnostic[], tests: LoadedTest[]): FileProblem[] {
  const skillOf = new Map(tests.map(({ test }) => [test.id, test.skill]));
  const problems: FileProblem[] = [];
  for (const { file, set } of diagnostics) {
    const list: string[] = [];
    for (const skill of ["reading", "listening"] as const) {
      const id = set[skill].testId;
      if (skillOf.get(id) !== skill) list.push(`${skill}.testId: no ${skill} test with id "${id}" in this folder`);
    }
    if (list.length > 0) problems.push({ file, problems: list });
  }
  return problems;
}

/** The small part of the Supabase client a diagnostic set import needs. */
export type DiagnosticImportClient = {
  from(table: "diagnostic_sets"): {
    upsert(values: { id: string; title: string; source: string; published: boolean; content: DiagnosticSet }): Result;
  };
};

/** Replaces a diagnostic set in the database. Throws on error. */
export async function importDiagnosticSet(loaded: LoadedDiagnostic, client: DiagnosticImportClient): Promise<void> {
  const { file, set } = loaded;
  const { error } = await client
    .from("diagnostic_sets")
    .upsert({ id: set.id, title: set.title, source: set.source, published: set.published, content: set });
  if (error) throw new Error(`${file}: diagnostic set import failed: ${error.message}`);
}

type DeckRow = { id: string; topic: string; level: string; title: string; title_bn: string; source: string; published: boolean };
type CardRow = {
  id: string;
  deck_id: string;
  word: string;
  part_of_speech: string | null;
  meaning_en: string;
  meaning_bn: string;
  example: string | null;
  source: string;
  position: number;
};

/** The small part of the Supabase client a deck import needs. */
export type DeckImportClient = {
  from(table: "vocab_decks"): { upsert(values: DeckRow): Result };
  from(table: "vocab_cards"): {
    upsert(values: CardRow[]): Result;
    delete(): { eq(column: "deck_id", value: string): { not(column: "id", operator: "in", value: string): Result } };
  };
};

/** The card rows of a deck, with stable ids. */
export function deckCardRows(deck: VocabDeck): CardRow[] {
  return deck.words.map((w, i) => ({
    id: deckCardId(deck.id, w.word),
    deck_id: deck.id,
    word: w.word,
    part_of_speech: w.partOfSpeech ?? null,
    meaning_en: w.meaningEn,
    meaning_bn: w.meaningBn,
    example: w.example ?? null,
    source: deck.source,
    position: i,
  }));
}

/** Replaces a deck: upserts its cards (keeping review progress) and removes words no longer in the file. */
export async function importDeck(loaded: LoadedDeck, client: DeckImportClient): Promise<void> {
  const { file, deck } = loaded;
  const deckResult = await client.from("vocab_decks").upsert({
    id: deck.id,
    topic: deck.topic,
    level: deck.level,
    title: deck.title,
    title_bn: deck.titleBn,
    source: deck.source,
    published: deck.published,
  });
  if (deckResult.error) throw new Error(`${file}: deck import failed: ${deckResult.error.message}`);
  const rows = deckCardRows(deck);
  const cards = await client.from("vocab_cards").upsert(rows);
  if (cards.error) throw new Error(`${file}: card import failed: ${cards.error.message}`);
  const ids = rows.map((r) => `"${r.id.replace(/"/g, "")}"`).join(",");
  const removed = await client.from("vocab_cards").delete().eq("deck_id", deck.id).not("id", "in", `(${ids})`);
  if (removed.error) throw new Error(`${file}: removing old cards failed: ${removed.error.message}`);
}

/** Uploads a test's media and replaces the test in the database. Throws on the first error. */
export async function importTest(loaded: LoadedTest, client: ImportClient, fs: ImportFs): Promise<void> {
  const { file, test } = loaded;
  for (const media of mediaPathsOf(test)) {
    const bytes = await fs.readBytes(path.join(path.dirname(file), media));
    const { error } = await client.storage
      .from(CONTENT_BUCKET)
      .upload(storagePathFor(test.id, media), bytes, { upsert: true, contentType: contentTypeFor(media) });
    if (error) {
      throw new Error(`${file}: upload of ${media} failed: ${error.message}`);
    }
  }

  const { error } = await client.rpc("import_test", { payload: toImportPayload(test) });
  if (error) {
    throw new Error(`${file}: database import failed: ${error.message}`);
  }

  // Sample answers go in a column users can't read, so they are written separately.
  if (test.skill === "writing") {
    const answers = [test.task1.modelAnswer, test.task2.modelAnswer];
    for (const [i, answer] of answers.entries()) {
      if (!answer) continue;
      const result = await client
        .from("test_parts")
        .update({ model_answer: answer })
        .eq("test_id", test.id)
        .eq("part_no", i + 1);
      if (result.error) throw new Error(`${file}: saving the Task ${i + 1} sample answer failed: ${result.error.message}`);
    }
  }
}
