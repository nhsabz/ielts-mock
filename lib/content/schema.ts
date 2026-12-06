import { z } from "zod";
import { exceedsWordLimit } from "../scoring/check-answer.ts";

/**
 * Zod schemas for test content files (content/samples and content-private).
 * Answers live in these files and in a locked-down database table; they are
 * never sent to the browser before an attempt is submitted.
 */

export const TEST_TYPES = ["academic", "general"] as const;
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const CONTENT_SKILLS = ["reading", "listening", "writing", "speaking"] as const;

export const QUESTION_GROUP_TYPES = [
  "tfng",
  "ynng",
  "matching_headings",
  "matching_information",
  "matching_features",
  "matching_sentence_endings",
  "mcq_single",
  "mcq_multiple",
  "sentence_completion",
  "summary_completion",
  "note_completion",
  "table_completion",
  "form_completion",
  "flow_chart_completion",
  "diagram_labelling",
  "plan_labelling",
  "map_labelling",
  "short_answer",
] as const;

export type QuestionGroupType = (typeof QUESTION_GROUP_TYPES)[number];
export type ContentSkill = (typeof CONTENT_SKILLS)[number];
export type TestType = (typeof TEST_TYPES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];

/** How the student answers a group: fixed choices or typed text. */
export type AnswerMode = "choice" | "multi_choice" | "text";

export const TFNG_OPTIONS = ["TRUE", "FALSE", "NOT GIVEN"] as const;
export const YNNG_OPTIONS = ["YES", "NO", "NOT GIVEN"] as const;

const TEXT_TYPES: ReadonlySet<QuestionGroupType> = new Set([
  "sentence_completion",
  "summary_completion",
  "note_completion",
  "table_completion",
  "form_completion",
  "flow_chart_completion",
  "short_answer",
]);

const LABELLING_TYPES: ReadonlySet<QuestionGroupType> = new Set([
  "diagram_labelling",
  "plan_labelling",
  "map_labelling",
]);

/** Labelling and completion groups may offer a box of options instead of free text. */
export function answerModeFor(type: QuestionGroupType, hasGroupOptions: boolean): AnswerMode {
  if (type === "mcq_multiple") return "multi_choice";
  if (TEXT_TYPES.has(type) || LABELLING_TYPES.has(type)) {
    return hasGroupOptions ? "choice" : "text";
  }
  return "choice";
}

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes, e.g. reading-sample-1");

/** A media file path relative to the content JSON file, e.g. "media/part1.mp3". */
const mediaPath = z
  .string()
  .regex(/^[\w./-]+\.(?:png|jpe?g|webp|svg|mp3|wav|m4a|ogg)$/i, "Use a relative path to an image or audio file")
  .refine((value) => !value.split("/").includes(".."), "Media paths can't go outside the test folder");

const option = z.object({
  key: z.string().min(1).max(8),
  text: z.string().min(1),
});
export type ContentOption = z.infer<typeof option>;

const wordLimit = z.object({
  maxWords: z.number().int().min(1).max(5),
  /** "NO MORE THAN TWO WORDS AND/OR A NUMBER": one number doesn't count as a word. */
  allowNumber: z.boolean().default(false),
});
export type WordLimit = z.infer<typeof wordLimit>;

const question = z.object({
  number: z.number().int().min(1).max(40),
  text: z.string().default(""),
  /** Per-question choices (MCQ single). */
  options: z.array(option).min(2).optional(),
  /** Accepted answers. Choice answers use option keys; text answers list every accepted spelling. */
  answers: z.array(z.string().trim().min(1)).min(1),
});

const questionGroup = z
  .object({
    type: z.enum(QUESTION_GROUP_TYPES),
    instructions: z.string().min(1),
    wordLimit: wordLimit.optional(),
    /** Shared choices for the group (headings, features, endings, MCQ multiple, labelling boxes). */
    options: z.array(option).min(2).optional(),
    /** mcq_multiple: how many letters to choose; equals the number of questions in the group. */
    choose: z.number().int().min(2).max(5).optional(),
    /** Diagram, plan, map or flow-chart image, relative to the JSON file. */
    image: mediaPath.optional(),
    /** Summary / note / table text shown above the gaps. Use [number] to mark where a gap is. */
    context: z.string().optional(),
    questions: z.array(question).min(1),
  })
  .superRefine((group, ctx) => {
    const mode = answerModeFor(group.type, Boolean(group.options));
    const fixed =
      group.type === "tfng" ? TFNG_OPTIONS : group.type === "ynng" ? YNNG_OPTIONS : undefined;

    if (group.type === "mcq_single") {
      group.questions.forEach((q, i) => {
        if (!q.options) {
          ctx.addIssue({ code: "custom", path: ["questions", i, "options"], message: "MCQ questions need options" });
        }
      });
    } else if (mode !== "text" && !fixed && !group.options) {
      ctx.addIssue({ code: "custom", path: ["options"], message: `${group.type} groups need options` });
    }

    if (group.type === "mcq_multiple") {
      if (group.choose !== group.questions.length) {
        ctx.addIssue({ code: "custom", path: ["choose"], message: "choose must equal the number of questions" });
      }
      const sets = group.questions.map((q) => [...q.answers].sort().join("|"));
      if (new Set(sets).size !== 1 || group.questions[0].answers.length !== group.choose) {
        ctx.addIssue({
          code: "custom",
          path: ["questions"],
          message: "Every mcq_multiple question lists the same full set of correct letters (as many as choose)",
        });
      }
    }

    if (mode === "text" && !group.wordLimit) {
      ctx.addIssue({ code: "custom", path: ["wordLimit"], message: "Text-answer groups need a word limit" });
    }

    // An accepted answer longer than the limit could never be marked correct.
    const limit = group.wordLimit;
    if (mode === "text" && limit) {
      group.questions.forEach((q, i) => {
        for (const answer of q.answers) {
          if (exceedsWordLimit(answer, limit)) {
            ctx.addIssue({
              code: "custom",
              path: ["questions", i, "answers"],
              message: `Question ${q.number}: "${answer}" is longer than the word limit, so it could never be marked correct`,
            });
          }
        }
      });
    }

    if (LABELLING_TYPES.has(group.type) && !group.image) {
      ctx.addIssue({ code: "custom", path: ["image"], message: "Labelling groups need an image" });
    }

    group.questions.forEach((q, i) => {
      const keys: readonly string[] | undefined = fixed ?? (q.options ?? group.options)?.map((o) => o.key);
      if (mode !== "text" && keys) {
        for (const answer of q.answers) {
          if (!keys.includes(answer)) {
            ctx.addIssue({
              code: "custom",
              path: ["questions", i, "answers"],
              message: `Answer "${answer}" is not one of the options (${keys.join(", ")})`,
            });
          }
        }
      }
    });
  });
export type ContentQuestionGroup = z.infer<typeof questionGroup>;

const baseTest = {
  id: slug,
  title: z.string().min(1).max(120),
  type: z.enum(TEST_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  /** Where the test came from, so it can be removed quickly if asked. */
  source: z.string().min(1),
  published: z.boolean().default(true),
};

const readingPassage = z.object({
  title: z.string().min(1),
  text: z.string().min(1),
  groups: z.array(questionGroup).min(1),
});

const listeningPart = z.object({
  audio: mediaPath,
  transcript: z.string().optional(),
  groups: z.array(questionGroup).min(1),
});

function checkNumbering(
  parts: { groups: { questions: { number: number }[] }[] }[],
  ctx: z.RefinementCtx,
) {
  const numbers = parts.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => q.number)));
  numbers.forEach((n, i) => {
    if (n !== i + 1) {
      ctx.addIssue({
        code: "custom",
        message: `Questions must be numbered 1, 2, 3… in order across the whole test; found ${n} at position ${i + 1}`,
      });
    }
  });
}

export const readingTestSchema = z
  .object({
    ...baseTest,
    skill: z.literal("reading"),
    durationMin: z.number().int().min(1).max(180).default(60),
    // A full test has 3 passages; a short exercise (used by the diagnostic) has 1 or 2.
    passages: z.array(readingPassage).min(1).max(3),
  })
  .superRefine((test, ctx) => checkNumbering(test.passages, ctx));

export const listeningTestSchema = z
  .object({
    ...baseTest,
    skill: z.literal("listening"),
    durationMin: z.number().int().min(1).max(180).default(30),
    // A full test has 4 parts; a short exercise (one recording, 5-10 questions) has 1.
    parts: z.array(listeningPart).min(1).max(4),
  })
  .superRefine((test, ctx) => checkNumbering(test.parts, ctx));

/** A sample answer, shown only after the essay is submitted. */
const modelAnswer = z.string().trim().min(50).max(12000).optional();

const writingTask1 = z.object({
  prompt: z.string().min(1),
  image: mediaPath.optional(),
  minWords: z.number().int().default(150),
  modelAnswer,
});

const writingTask2 = z.object({
  prompt: z.string().min(1),
  minWords: z.number().int().default(250),
  modelAnswer,
});

export const writingTestSchema = z
  .object({
    ...baseTest,
    skill: z.literal("writing"),
    durationMin: z.number().int().min(1).max(180).default(60),
    task1: writingTask1,
    task2: writingTask2,
  })
  .superRefine((test, ctx) => {
    if (test.type === "academic" && !test.task1.image) {
      ctx.addIssue({ code: "custom", path: ["task1", "image"], message: "Academic Task 1 needs a chart image" });
    }
  });

export const speakingTestSchema = z.object({
  ...baseTest,
  skill: z.literal("speaking"),
  durationMin: z.number().int().min(1).max(60).default(14),
  part1: z.object({ questions: z.array(z.string().min(1)).min(4).max(12) }),
  part2: z.object({
    topic: z.string().min(1),
    bullets: z.array(z.string().min(1)).min(2).max(5),
    finalLine: z.string().min(1),
  }),
  part3: z.object({ questions: z.array(z.string().min(1)).min(3).max(8) }),
});

export const contentTestSchema = z.discriminatedUnion("skill", [
  readingTestSchema,
  listeningTestSchema,
  writingTestSchema,
  speakingTestSchema,
]);

export type ReadingTestContent = z.output<typeof readingTestSchema>;
export type ListeningTestContent = z.output<typeof listeningTestSchema>;
export type WritingTestContent = z.output<typeof writingTestSchema>;
export type SpeakingTestContent = z.output<typeof speakingTestSchema>;
export type ContentTest = z.output<typeof contentTestSchema>;

/** Every media path a test references, relative to its JSON file. */
export function mediaPathsOf(test: ContentTest): string[] {
  const groupImages = (parts: { groups: ContentQuestionGroup[] }[]) =>
    parts.flatMap((p) => p.groups.flatMap((g) => (g.image ? [g.image] : [])));
  switch (test.skill) {
    case "reading":
      return groupImages(test.passages);
    case "listening":
      return [...test.parts.map((p) => p.audio), ...groupImages(test.parts)];
    case "writing":
      return test.task1.image ? [test.task1.image] : [];
    case "speaking":
      return [];
  }
}

/** Total number of marks (questions) in a Reading or Listening test. */
export function questionCount(test: ReadingTestContent | ListeningTestContent): number {
  const parts = test.skill === "reading" ? test.passages : test.parts;
  return parts.reduce((sum, p) => sum + p.groups.reduce((s, g) => s + g.questions.length, 0), 0);
}
