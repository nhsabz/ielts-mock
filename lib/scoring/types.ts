import type { AnswerMode, QuestionGroupType, TestType, WordLimit } from "@/lib/content/schema";

/** Server-only view of a Reading/Listening test: what's needed to mark it. */
export type AnswerKeyGroup = {
  type: QuestionGroupType;
  mode: AnswerMode;
  part: number;
  wordLimit?: WordLimit;
  choose?: number;
  questions: { number: number; answers: string[] }[];
};

export type AnswerKey = {
  testId: string;
  skill: "reading" | "listening";
  testType: TestType;
  totalQuestions: number;
  groups: AnswerKeyGroup[];
};

/** What the student submitted, keyed by question number ("1".."40"). */
export type StudentAnswers = Record<string, string | string[]>;

export type QuestionResult = {
  number: number;
  part: number;
  type: QuestionGroupType;
  userAnswer: string | string[] | null;
  correctAnswers: string[];
  correct: boolean;
};

export type BreakdownRow = { key: string; correct: number; total: number };

export type ScoreResult = {
  rawScore: number;
  totalQuestions: number;
  band: number;
  questions: QuestionResult[];
  byPart: BreakdownRow[];
  byType: BreakdownRow[];
};
