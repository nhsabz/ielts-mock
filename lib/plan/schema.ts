import { z } from "zod";
import { SKILLS } from "@/lib/skills";

/** What a study plan task can practise: the four skills plus the diagnostic's grammar and vocabulary. */
export const TASK_SKILLS = [...SKILLS, "grammar", "vocabulary"] as const;
export type TaskSkill = (typeof TASK_SKILLS)[number];

export const TASK_KINDS = ["test", "lesson", "activity"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

/** Days of daily tasks in one plan; weekly goals cover the rest of the time to the exam. */
export const PLAN_DAYS = 14;
export const MAX_PLAN_WEEKS = 12;

const text = (max: number) => z.string().trim().min(1).max(max);

const replyTask = z.object({
  title: text(160),
  titleBn: text(240),
  skill: z.enum(TASK_SKILLS),
  kind: z.enum(TASK_KINDS),
  /** A test id from the catalog for "test", a lesson slug for "lesson", otherwise empty. */
  ref: z.string().trim().max(100).nullish(),
  minutes: z.number().int().min(5).max(120),
});

/** The AI's reply. Parsed with this schema; invalid replies are retried once, then the next provider is tried. */
export const studyPlanReplySchema = z.object({
  summary: text(1200),
  summaryBn: text(1800),
  weeks: z
    .array(
      z.object({
        week: z.number().int().min(1).max(MAX_PLAN_WEEKS),
        focus: text(200),
        focusBn: text(300),
        goals: z.array(text(240)).min(1).max(5),
        goalsBn: z.array(text(360)).min(1).max(5),
      }),
    )
    .min(1)
    .max(MAX_PLAN_WEEKS),
  days: z
    .array(z.object({ day: z.number().int().min(1).max(PLAN_DAYS), tasks: z.array(replyTask).min(1).max(4) }))
    .min(1)
    .max(PLAN_DAYS),
});
export type StudyPlanReply = z.infer<typeof studyPlanReplySchema>;

/** The part of the plan kept on the plan row; daily tasks become study_tasks rows. */
export const storedPlanSchema = studyPlanReplySchema.pick({ summary: true, summaryBn: true, weeks: true });
export type StoredPlan = z.infer<typeof storedPlanSchema>;

export type CatalogTest = { id: string; skill: (typeof SKILLS)[number]; title: string; difficulty: string; minutes: number };
export type CatalogLesson = { slug: string; skill: (typeof SKILLS)[number]; title: string };

/** Everything the plan is made from. Stored on the plan so a retry uses the same inputs. */
export const planInputsSchema = z.object({
  language: z.enum(["en", "bn"]),
  testType: z.enum(["academic", "general"]),
  targetBand: z.number(),
  examDate: z.string().nullable(),
  startDate: z.string(),
  weeks: z.number().int().min(1).max(MAX_PLAN_WEEKS),
  minutesPerDay: z.number().int().min(15).max(240),
  bands: z.record(z.string(), z.object({ low: z.number(), mid: z.number(), high: z.number() }).nullable()),
  weakAreas: z.array(z.string().max(200)).max(20),
  catalog: z.object({
    tests: z.array(
      z.object({ id: z.string(), skill: z.enum(SKILLS), title: z.string(), difficulty: z.string(), minutes: z.number() }),
    ),
    lessons: z.array(z.object({ slug: z.string(), skill: z.enum(SKILLS), title: z.string() })),
  }),
});
export type PlanInputs = z.infer<typeof planInputsSchema>;

export type NewTask = {
  dueDate: string;
  position: number;
  title: string;
  titleBn: string;
  skill: TaskSkill;
  kind: TaskKind;
  testId: string | null;
  lessonId: string | null;
  minutes: number;
};
