import type { TestSummary } from "@/lib/content/public";
import { daysUntilExam } from "@/lib/dates/exam-countdown";
import type { BandRange, WeakArea } from "@/lib/diagnostic/estimate";
import type { Profile } from "@/lib/profile/schema";
import type { Lesson } from "@/lib/study/types";
import { SKILLS, type Skill } from "@/lib/skills";
import {
  MAX_PLAN_WEEKS,
  PLAN_DAYS,
  type CatalogLesson,
  type CatalogTest,
  type NewTask,
  type PlanInputs,
  type StudyPlanReply,
} from "./schema";

/** Tests per skill offered to the model: enough choice without a huge prompt. */
export const CATALOG_PER_SKILL = 12;

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Weeks of goals: up to the exam (at most 12), or 4 when there is no exam date. */
export function planWeeks(examDate: string | undefined, today: string): number {
  if (!examDate) return 4;
  const days = daysUntilExam(examDate, today);
  return Math.min(MAX_PLAN_WEEKS, Math.max(1, Math.ceil(days / 7)));
}

/** More time each day as the exam gets closer. */
export function minutesPerDay(examDate: string | undefined, today: string): number {
  if (!examDate) return 45;
  const days = daysUntilExam(examDate, today);
  if (days <= 14) return 90;
  if (days <= 45) return 60;
  return 45;
}

/**
 * Tests the plan may link to: published tests of the student's type (Listening
 * and Speaking are the same for both), untried ones first.
 */
export function buildCatalog(
  tests: TestSummary[],
  lessons: readonly Lesson[],
  testType: Profile["testType"],
  triedTestIds: ReadonlySet<string>,
): { tests: CatalogTest[]; lessons: CatalogLesson[] } {
  const chosen = SKILLS.flatMap((skill) =>
    tests
      .filter((t) => t.skill === skill && (skill === "listening" || skill === "speaking" || t.type === testType))
      .sort((a, b) => Number(triedTestIds.has(a.id)) - Number(triedTestIds.has(b.id)))
      .slice(0, CATALOG_PER_SKILL)
      .map((t) => ({ id: t.id, skill, title: t.title, difficulty: t.difficulty, minutes: t.durationMin })),
  );
  return {
    tests: chosen,
    lessons: lessons.map((l) => ({ slug: l.slug, skill: l.skill, title: l.title.en })),
  };
}

/** Weak areas as short English lines for the prompt. */
export function describeWeakAreas(areas: WeakArea[]): string[] {
  return areas.map((a) => {
    if (a.kind === "skill") return `${a.skill}: about band ${a.band}, ${a.gap} below target`;
    if (a.kind === "grammar") return `${a.area}: ${a.correct}/${a.total} correct in the diagnostic`;
    return `${a.skill} question type ${a.type}: ${a.correct}/${a.total} correct`;
  });
}

export function buildPlanInputs(input: {
  profile: Pick<Profile, "language" | "testType" | "targetBand" | "examDate">;
  today: string;
  bands: Partial<Record<Skill, BandRange | null>>;
  weakAreas: string[];
  catalog: PlanInputs["catalog"];
}): PlanInputs {
  const { profile, today } = input;
  return {
    language: profile.language,
    testType: profile.testType,
    targetBand: profile.targetBand,
    examDate: profile.examDate ?? null,
    startDate: today,
    weeks: planWeeks(profile.examDate, today),
    minutesPerDay: minutesPerDay(profile.examDate, today),
    bands: Object.fromEntries(SKILLS.map((s) => [s, input.bands[s] ?? null])),
    weakAreas: input.weakAreas.slice(0, 20),
    catalog: input.catalog,
  };
}

/**
 * Daily tasks from the model's reply, dated from the plan's start. A test id or
 * lesson the catalog doesn't have is dropped (the task stays, without a link),
 * so a task never points at something that isn't in the app.
 */
export function tasksFromReply(reply: StudyPlanReply, inputs: Pick<PlanInputs, "startDate" | "catalog">): NewTask[] {
  const tests = new Map(inputs.catalog.tests.map((t) => [t.id, t]));
  const lessons = new Set(inputs.catalog.lessons.map((l) => l.slug));
  const byDay = new Map<number, StudyPlanReply["days"][number]["tasks"]>();
  for (const day of reply.days) byDay.set(day.day, [...(byDay.get(day.day) ?? []), ...day.tasks]);

  const tasks: NewTask[] = [];
  for (let day = 1; day <= PLAN_DAYS; day++) {
    (byDay.get(day) ?? []).slice(0, 4).forEach((task, position) => {
      const ref = task.ref?.trim() || null;
      const test = task.kind === "test" && ref ? tests.get(ref) : undefined;
      const lesson = task.kind === "lesson" && ref && lessons.has(ref) ? ref : null;
      tasks.push({
        dueDate: addDays(inputs.startDate, day - 1),
        position,
        title: task.title,
        titleBn: task.titleBn,
        // A linked test decides the skill, whatever the model said.
        skill: test?.skill ?? task.skill,
        kind: test ? "test" : lesson ? "lesson" : "activity",
        testId: test?.id ?? null,
        lessonId: lesson,
        minutes: Math.min(180, Math.max(5, task.minutes)),
      });
    });
  }
  return tasks;
}
