import type { QuestionGroupType } from "@/lib/content/schema";
import { SKILLS, type Skill } from "@/lib/skills";
import { listeningLessons } from "./lessons/listening";
import { readingLessons } from "./lessons/reading";
import { speakingLessons } from "./lessons/speaking";
import { writingLessons } from "./lessons/writing";
import type { Lesson } from "./types";

export type { Bi, Lesson } from "./types";

/** All lessons, grouped by skill in the order students meet them. */
export const LESSONS: readonly Lesson[] = [...listeningLessons, ...readingLessons, ...writingLessons, ...speakingLessons];

export function getLesson(slug: string): Lesson | null {
  return LESSONS.find((l) => l.slug === slug) ?? null;
}

export function lessonsFor(skill: Skill): Lesson[] {
  return LESSONS.filter((l) => l.skill === skill);
}

/** Skills that have lessons, in the app's usual order. */
export function studySkills(): Skill[] {
  return SKILLS.filter((s) => LESSONS.some((l) => l.skill === s));
}

/** The lessons before and after this one within the same skill. */
export function neighbours(slug: string): { previous: Lesson | null; next: Lesson | null } {
  const lesson = getLesson(slug);
  if (!lesson) return { previous: null, next: null };
  const list = lessonsFor(lesson.skill);
  const i = list.findIndex((l) => l.slug === slug);
  return { previous: list[i - 1] ?? null, next: list[i + 1] ?? null };
}

/** The lesson that teaches a question type in a skill, e.g. for "Focus" links on a result page. */
export function lessonForQuestionType(skill: Skill, type: QuestionGroupType): Lesson | null {
  return lessonsFor(skill).find((l) => l.questionTypes?.includes(type)) ?? null;
}

/** Where to practise what a lesson teaches. */
export function practiceHref(lesson: Lesson): string {
  return `/${lesson.skill}`;
}
