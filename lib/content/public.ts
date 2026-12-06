import {
  TFNG_OPTIONS,
  YNNG_OPTIONS,
  answerModeFor,
  questionCount,
  type AnswerMode,
  type ContentOption,
  type ContentQuestionGroup,
  type ContentSkill,
  type ContentTest,
  type Difficulty,
  type ListeningTestContent,
  type QuestionGroupType,
  type ReadingTestContent,
  type SpeakingTestContent,
  type TestType,
  type WordLimit,
  type WritingTestContent,
} from "./schema";
import { CONTENT_BUCKET, storagePathFor } from "./storage-paths";

/**
 * Answer-free shapes that are safe to send to the browser. Both the mock
 * (sample files) and Supabase data sources produce these.
 */

export type TestSummary = {
  id: string;
  skill: ContentSkill;
  title: string;
  type: TestType;
  difficulty: Difficulty;
  durationMin: number;
  source: string;
};

export type PublicQuestion = {
  number: number;
  text: string;
  options?: ContentOption[];
};

export type PublicGroup = {
  type: QuestionGroupType;
  mode: AnswerMode;
  instructions: string;
  wordLimit?: WordLimit;
  options?: ContentOption[];
  choose?: number;
  imageUrl?: string;
  context?: string;
  questions: PublicQuestion[];
};

export type PublicReadingTest = TestSummary & {
  skill: "reading";
  totalQuestions: number;
  passages: { title: string; text: string; groups: PublicGroup[] }[];
};

export type PublicListeningPart = {
  audioUrl: string;
  groups: PublicGroup[];
};

/** Listening without answers or transcripts; transcripts are shown only after submit. */
export type PublicListeningTest = TestSummary & {
  skill: "listening";
  totalQuestions: number;
  parts: PublicListeningPart[];
};

export type CueCard = { topic: string; bullets: string[]; finalLine: string };

/** Speaking has no answers to hide: the questions are the whole test. */
export type PublicSpeakingTest = TestSummary & {
  skill: "speaking";
  part1: string[];
  part2: CueCard;
  part3: string[];
};

export type PublicWritingTask = {
  prompt: string;
  imageUrl?: string;
  /** Storage location as "<bucket>/<path>", kept with the submitted essay. */
  imagePath?: string;
  minWords: number;
};

export type PublicWritingTest = TestSummary & {
  skill: "writing";
  task1: PublicWritingTask;
  task2: PublicWritingTask;
};

/** Turns a relative media path into a URL the browser can load. */
export type MediaUrlResolver = (relativePath: string) => string;

export function fixedOptionsFor(type: QuestionGroupType): ContentOption[] | undefined {
  const fixed = type === "tfng" ? TFNG_OPTIONS : type === "ynng" ? YNNG_OPTIONS : undefined;
  return fixed?.map((key) => ({ key, text: key }));
}

export function toPublicGroup(group: ContentQuestionGroup, resolveMedia: MediaUrlResolver): PublicGroup {
  return {
    type: group.type,
    mode: answerModeFor(group.type, Boolean(group.options)),
    instructions: group.instructions,
    wordLimit: group.wordLimit,
    options: group.options ?? fixedOptionsFor(group.type),
    choose: group.choose,
    imageUrl: group.image ? resolveMedia(group.image) : undefined,
    context: group.context,
    questions: group.questions.map((q) => ({ number: q.number, text: q.text, options: q.options })),
  };
}

export function toSummary(test: ContentTest): TestSummary {
  return {
    id: test.id,
    skill: test.skill,
    title: test.title,
    type: test.type,
    difficulty: test.difficulty,
    durationMin: test.durationMin,
    source: test.source,
  };
}

export function toPublicReadingTest(
  test: ReadingTestContent,
  resolveMedia: MediaUrlResolver,
): PublicReadingTest {
  return {
    ...toSummary(test),
    skill: "reading",
    totalQuestions: questionCount(test),
    passages: test.passages.map((p) => ({
      title: p.title,
      text: p.text,
      groups: p.groups.map((g) => toPublicGroup(g, resolveMedia)),
    })),
  };
}

export function toPublicListeningTest(
  test: ListeningTestContent,
  resolveMedia: MediaUrlResolver,
): PublicListeningTest {
  return {
    ...toSummary(test),
    skill: "listening",
    totalQuestions: questionCount(test),
    parts: test.parts.map((p) => ({
      audioUrl: resolveMedia(p.audio),
      groups: p.groups.map((g) => toPublicGroup(g, resolveMedia)),
    })),
  };
}

export function toPublicSpeakingTest(test: SpeakingTestContent): PublicSpeakingTest {
  return {
    ...toSummary(test),
    skill: "speaking",
    part1: test.part1.questions,
    part2: test.part2,
    part3: test.part3.questions,
  };
}

export function toPublicWritingTest(
  test: WritingTestContent,
  resolveMedia: MediaUrlResolver,
): PublicWritingTest {
  return {
    ...toSummary(test),
    skill: "writing",
    task1: {
      prompt: test.task1.prompt,
      imageUrl: test.task1.image ? resolveMedia(test.task1.image) : undefined,
      imagePath: test.task1.image ? `${CONTENT_BUCKET}/${storagePathFor(test.id, test.task1.image)}` : undefined,
      minWords: test.task1.minWords,
    },
    task2: { prompt: test.task2.prompt, minWords: test.task2.minWords },
  };
}
