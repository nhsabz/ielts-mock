import { rawScoreToBand } from "./bands";
import { isChoiceCorrect, isTextAnswerCorrect } from "./check-answer";
import type { AnswerKey, AnswerKeyGroup, BreakdownRow, QuestionResult, ScoreResult, StudentAnswers } from "./types";

function asText(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function asList(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  return typeof value === "string" && value ? [value] : [];
}

function scoreGroup(group: AnswerKeyGroup, answers: StudentAnswers): QuestionResult[] {
  if (group.mode === "multi_choice") {
    // One mark per correct letter, up to the number of questions; extra letters are ignored.
    const correctSet = group.questions[0].answers.map((a) => a.toLowerCase());
    const chosen = [
      ...new Set(asList(answers[String(group.questions[0].number)]).map((a) => a.trim().toLowerCase())),
    ].slice(0, group.choose ?? group.questions.length);
    const hits = chosen.filter((c) => correctSet.includes(c)).length;
    return group.questions.map((q, i) => ({
      number: q.number,
      part: group.part,
      type: group.type,
      userAnswer: chosen.length > 0 ? chosen.map((c) => c.toUpperCase()) : null,
      correctAnswers: q.answers,
      correct: i < hits,
    }));
  }

  return group.questions.map((q) => {
    const given = asText(answers[String(q.number)]);
    const correct =
      group.mode === "text"
        ? isTextAnswerCorrect(given, q.answers, group.wordLimit)
        : isChoiceCorrect(given, q.answers);
    return {
      number: q.number,
      part: group.part,
      type: group.type,
      userAnswer: given.trim() ? given.trim() : null,
      correctAnswers: q.answers,
      correct,
    };
  });
}

function breakdown(results: QuestionResult[], keyOf: (r: QuestionResult) => string): BreakdownRow[] {
  const rows = new Map<string, BreakdownRow>();
  for (const r of results) {
    const key = keyOf(r);
    const row = rows.get(key) ?? { key, correct: 0, total: 0 };
    row.total += 1;
    if (r.correct) row.correct += 1;
    rows.set(key, row);
  }
  return [...rows.values()];
}

/** Marks a Reading or Listening attempt. Runs only on the server. */
export function scoreAttempt(key: AnswerKey, answers: StudentAnswers): ScoreResult {
  const questions = key.groups.flatMap((g) => scoreGroup(g, answers)).sort((a, b) => a.number - b.number);
  const rawScore = questions.filter((q) => q.correct).length;
  return {
    rawScore,
    totalQuestions: key.totalQuestions,
    band: rawScoreToBand(key.skill, key.testType, rawScore, key.totalQuestions),
    questions,
    byPart: breakdown(questions, (q) => String(q.part)),
    byType: breakdown(questions, (q) => q.type),
  };
}
