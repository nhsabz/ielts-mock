import type { QuestionGroupType } from "@/lib/content/schema";
import type { Skill } from "@/lib/skills";

/** A text in English and Bangla. Bangla keeps English technical words in English. */
export type Bi = { en: string; bn: string };

export type Lesson = {
  slug: string;
  skill: Skill;
  title: Bi;
  /** One or two sentences: what this lesson is about. */
  summary: Bi;
  /** Rough reading time. */
  minutes: number;
  /** The key ideas to remember. */
  points: Bi[];
  /** A step-by-step method, when the task has one. */
  steps?: Bi[];
  /** A short worked example in English (IELTS answers are in English). */
  example?: { title: Bi; lines: string[] };
  /** Useful words or phrases with their meaning. */
  phrases?: { phrase: string; meaning: Bi }[];
  mistakes: Bi[];
  /** Question types this lesson helps with, for "Focus" links on results. */
  questionTypes?: QuestionGroupType[];
  /** File names of the original handout PDFs in the private "study" bucket. */
  handouts?: string[];
};
