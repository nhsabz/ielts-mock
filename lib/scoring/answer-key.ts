import {
  answerModeFor,
  questionCount,
  type ListeningTestContent,
  type ReadingTestContent,
} from "@/lib/content/schema";
import type { AnswerKey } from "./types";

/** Builds the marking key straight from a content file (used with the sample tests). */
export function answerKeyFromContent(test: ReadingTestContent | ListeningTestContent): AnswerKey {
  const parts = test.skill === "reading" ? test.passages : test.parts;
  return {
    testId: test.id,
    skill: test.skill,
    testType: test.type,
    totalQuestions: questionCount(test),
    groups: parts.flatMap((part, i) =>
      part.groups.map((g) => ({
        type: g.type,
        mode: answerModeFor(g.type, Boolean(g.options)),
        part: i + 1,
        wordLimit: g.wordLimit,
        choose: g.choose,
        questions: g.questions.map((q) => ({ number: q.number, answers: q.answers })),
      })),
    ),
  };
}
