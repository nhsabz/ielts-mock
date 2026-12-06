import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { CONTENT_BUCKET } from "@/lib/content/import";
import {
  fixedOptionsFor,
  toPublicListeningTest,
  toPublicReadingTest,
  toPublicSpeakingTest,
  toPublicWritingTest,
  toSummary,
  type PublicGroup,
  type PublicListeningTest,
  type PublicReadingTest,
  type PublicSpeakingTest,
  type PublicWritingTest,
  type TestSummary,
} from "@/lib/content/public";
import { getSampleTest, listSampleTests, sampleMediaUrl } from "@/lib/content/samples";
import {
  DIFFICULTIES,
  QUESTION_GROUP_TYPES,
  TEST_TYPES,
  answerModeFor,
  speakingTestSchema,
  type ContentSkill,
} from "@/lib/content/schema";
import { answerKeyFromContent } from "@/lib/scoring/answer-key";
import type { AnswerKey } from "@/lib/scoring/types";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

const SIGNED_URL_SECONDS = 60 * 60 * 3;

const optionSchema = z.object({ key: z.string(), text: z.string() });
const wordLimitSchema = z.object({ maxWords: z.number(), allowNumber: z.boolean() });

const testRowSchema = z.object({
  id: z.string(),
  skill: z.enum(["reading", "listening", "writing", "speaking"]),
  type: z.enum(TEST_TYPES),
  title: z.string(),
  difficulty: z.enum(DIFFICULTIES),
  source: z.string(),
  duration_min: z.number(),
});

const groupRowSchema = z.object({
  position: z.number(),
  type: z.enum(QUESTION_GROUP_TYPES),
  instructions: z.string(),
  word_limit: wordLimitSchema.nullable(),
  options: z.array(optionSchema).nullable(),
  choose: z.number().nullable(),
  image_path: z.string().nullable(),
  context: z.string().nullable(),
  questions: z.array(
    z.object({ number: z.number(), text: z.string(), options: z.array(optionSchema).nullable() }),
  ),
});

const partRowSchema = z.object({
  part_no: z.number(),
  title: z.string().nullable(),
  passage_text: z.string().nullable(),
  prompt: z.string().nullable(),
  audio_path: z.string().nullable(),
  image_path: z.string().nullable(),
  min_words: z.number().nullable(),
  content: z.unknown(),
  question_groups: z.array(groupRowSchema),
});

const TEST_COLUMNS = "id, skill, type, title, difficulty, source, duration_min";
const PART_COLUMNS =
  "part_no, title, passage_text, audio_path, prompt, image_path, min_words, content, question_groups(position, type, instructions, word_limit, options, choose, image_path, context, questions(number, text, options))";

function summaryFromRow(row: z.infer<typeof testRowSchema>): TestSummary {
  return {
    id: row.id,
    skill: row.skill,
    title: row.title,
    type: row.type,
    difficulty: row.difficulty,
    durationMin: row.duration_min,
    source: row.source,
  };
}

export async function listTests(skill: ContentSkill): Promise<TestSummary[]> {
  if (isMockAuthEnabled()) {
    return listSampleTests(skill).map(toSummary);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("tests").select(TEST_COLUMNS).eq("skill", skill).order("title");
  if (error) throw new Error(`Could not load tests: ${error.message}`);
  return z.array(testRowSchema).parse(data).map(summaryFromRow);
}

async function loadTestWithParts(id: string, skill: ContentSkill) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tests")
    .select(`${TEST_COLUMNS}, test_parts(${PART_COLUMNS})`)
    .eq("id", id)
    .eq("skill", skill)
    .maybeSingle();
  if (error) throw new Error(`Could not load test: ${error.message}`);
  if (!data) return null;
  const row = testRowSchema.extend({ test_parts: z.array(partRowSchema) }).parse(data);
  const parts = [...row.test_parts].sort((a, b) => a.part_no - b.part_no);
  for (const part of parts) part.question_groups.sort((a, b) => a.position - b.position);

  const imagePaths = parts.flatMap((p) => [p.audio_path, p.image_path, ...p.question_groups.map((g) => g.image_path)]);
  const wanted = [...new Set(imagePaths.filter((p): p is string => Boolean(p)))];
  const urls = new Map<string, string>();
  if (wanted.length > 0) {
    const { data: signed } = await supabase.storage.from(CONTENT_BUCKET).createSignedUrls(wanted, SIGNED_URL_SECONDS);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
  }
  return { row, parts, urlFor: (p: string | null) => (p ? urls.get(p) : undefined) };
}

export async function getReadingTest(id: string): Promise<PublicReadingTest | null> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(id);
    return test?.skill === "reading" ? toPublicReadingTest(test, (p) => sampleMediaUrl(id, p)) : null;
  }
  const loaded = await loadTestWithParts(id, "reading");
  if (!loaded) return null;
  const { row, parts, urlFor } = loaded;
  const passages = parts.map((p) => ({
    title: p.title ?? "",
    text: p.passage_text ?? "",
    groups: p.question_groups.map((g) => publicGroupFromRow(g, urlFor)),
  }));
  return {
    ...summaryFromRow(row),
    skill: "reading",
    totalQuestions: passages.reduce((n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0), 0),
    passages,
  };
}

export async function getListeningTest(id: string): Promise<PublicListeningTest | null> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(id);
    return test?.skill === "listening" ? toPublicListeningTest(test, (p) => sampleMediaUrl(id, p)) : null;
  }
  const loaded = await loadTestWithParts(id, "listening");
  if (!loaded) return null;
  const { row, parts, urlFor } = loaded;
  const listeningParts = parts.map((p) => ({
    audioUrl: urlFor(p.audio_path) ?? "",
    groups: p.question_groups.map((g) => publicGroupFromRow(g, urlFor)),
  }));
  return {
    ...summaryFromRow(row),
    skill: "listening",
    totalQuestions: listeningParts.reduce((n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0), 0),
    parts: listeningParts,
  };
}

/**
 * Listening transcripts, one per part. Users can't read this column, so only
 * call this for an attempt the user has already submitted.
 */
export async function getListeningTranscripts(testId: string): Promise<string[]> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(testId);
    return test?.skill === "listening" ? test.parts.map((p) => p.transcript ?? "") : [];
  }
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("test_parts").select("part_no, transcript").eq("test_id", testId);
  if (error) return [];
  return z
    .array(z.object({ part_no: z.number(), transcript: z.string().nullable() }))
    .parse(data)
    .sort((a, b) => a.part_no - b.part_no)
    .map((row) => row.transcript ?? "");
}

export async function getSpeakingTest(id: string): Promise<PublicSpeakingTest | null> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(id);
    return test?.skill === "speaking" ? toPublicSpeakingTest(test) : null;
  }
  const loaded = await loadTestWithParts(id, "speaking");
  if (!loaded) return null;
  const { row, parts } = loaded;
  const content = (n: number) => parts.find((p) => p.part_no === n)?.content;
  const part1 = speakingTestSchema.shape.part1.safeParse(content(1));
  const part2 = speakingTestSchema.shape.part2.safeParse(content(2));
  const part3 = speakingTestSchema.shape.part3.safeParse(content(3));
  if (!part1.success || !part2.success || !part3.success) return null;
  return {
    ...summaryFromRow(row),
    skill: "speaking",
    part1: part1.data.questions,
    part2: part2.data,
    part3: part3.data.questions,
  };
}

export async function getWritingTest(id: string): Promise<PublicWritingTest | null> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(id);
    return test?.skill === "writing" ? toPublicWritingTest(test, (p) => sampleMediaUrl(id, p)) : null;
  }
  const loaded = await loadTestWithParts(id, "writing");
  if (!loaded) return null;
  const { row, parts, urlFor } = loaded;
  const task = (n: number, fallbackMin: number) => {
    const part = parts.find((p) => p.part_no === n);
    return {
      prompt: part?.prompt ?? "",
      imageUrl: urlFor(part?.image_path ?? null),
      imagePath: part?.image_path ? `${CONTENT_BUCKET}/${part.image_path}` : undefined,
      minWords: part?.min_words ?? fallbackMin,
    };
  };
  return { ...summaryFromRow(row), skill: "writing", task1: task(1, 150), task2: task(2, 250) };
}

function publicGroupFromRow(
  g: z.infer<typeof groupRowSchema>,
  urlFor: (path: string | null) => string | undefined,
): PublicGroup {
  return {
    type: g.type,
    mode: answerModeFor(g.type, Boolean(g.options)),
    instructions: g.instructions,
    wordLimit: g.word_limit ?? undefined,
    options: g.options ?? fixedOptionsFor(g.type),
    choose: g.choose ?? undefined,
    imageUrl: urlFor(g.image_path),
    context: g.context ?? undefined,
    questions: [...g.questions]
      .sort((a, b) => a.number - b.number)
      .map((q) => ({ number: q.number, text: q.text, options: q.options ?? undefined })),
  };
}

const answerRowSchema = z.object({ number: z.number(), answers: z.array(z.string()) });
const keyPartSchema = z.object({
  part_no: z.number(),
  question_groups: z.array(
    z.object({
      position: z.number(),
      type: z.enum(QUESTION_GROUP_TYPES),
      word_limit: wordLimitSchema.nullable(),
      options: z.array(optionSchema).nullable(),
      choose: z.number().nullable(),
      questions: z.array(z.object({ number: z.number() })),
    }),
  ),
});

/** The marking key. Reads the locked answer table, so only call it while scoring on the server. */
export async function getAnswerKey(testId: string): Promise<AnswerKey | null> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(testId);
    return test && (test.skill === "reading" || test.skill === "listening") ? answerKeyFromContent(test) : null;
  }

  const admin = createSupabaseAdminClient();
  const [testRes, partsRes, answersRes] = await Promise.all([
    admin.from("tests").select(TEST_COLUMNS).eq("id", testId).maybeSingle(),
    admin
      .from("test_parts")
      .select("part_no, question_groups(position, type, word_limit, options, choose, questions(number))")
      .eq("test_id", testId),
    admin.from("question_answers").select("number, answers").eq("test_id", testId),
  ]);
  const error = testRes.error ?? partsRes.error ?? answersRes.error;
  if (error) throw new Error(`Could not load answer key: ${error.message}`);
  if (!testRes.data) return null;

  const test = testRowSchema.parse(testRes.data);
  if (test.skill !== "reading" && test.skill !== "listening") return null;
  const answers = new Map(z.array(answerRowSchema).parse(answersRes.data).map((a) => [a.number, a.answers]));
  const parts = z.array(keyPartSchema).parse(partsRes.data).sort((a, b) => a.part_no - b.part_no);

  const groups = parts.flatMap((p) =>
    [...p.question_groups]
      .sort((a, b) => a.position - b.position)
      .map((g) => ({
        type: g.type,
        mode: answerModeFor(g.type, Boolean(g.options)),
        part: p.part_no,
        wordLimit: g.word_limit ?? undefined,
        choose: g.choose ?? undefined,
        questions: [...g.questions]
          .sort((a, b) => a.number - b.number)
          .map((q) => ({ number: q.number, answers: answers.get(q.number) ?? [] })),
      })),
  );

  return {
    testId,
    skill: test.skill,
    testType: test.type,
    totalQuestions: groups.reduce((n, g) => n + g.questions.length, 0),
    groups,
  };
}

export type ModelAnswers = Partial<Record<1 | 2, string>>;

/**
 * Sample answers for a Writing test. Users can't read this column, so only
 * call this for an attempt the user has already submitted.
 */
export async function getWritingModelAnswers(testId: string): Promise<ModelAnswers> {
  if (isMockAuthEnabled()) {
    const test = getSampleTest(testId);
    if (test?.skill !== "writing") return {};
    return { 1: test.task1.modelAnswer, 2: test.task2.modelAnswer };
  }
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("test_parts").select("part_no, model_answer").eq("test_id", testId);
  if (error) return {};
  const rows = z.array(z.object({ part_no: z.number(), model_answer: z.string().nullable() })).parse(data);
  const answers: ModelAnswers = {};
  for (const row of rows) {
    if ((row.part_no === 1 || row.part_no === 2) && row.model_answer) answers[row.part_no] = row.model_answer;
  }
  return answers;
}
