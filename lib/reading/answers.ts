import type { AttemptAnswers } from "@/lib/attempts/types";
import type { PublicGroup } from "@/lib/content/public";

type GroupShape = Pick<PublicGroup, "mode" | "questions">;

/**
 * Question numbers that have an answer. For "choose N letters" groups the
 * letters are stored under the first question number, so each chosen letter
 * counts as one answered question.
 */
export function answeredQuestions(groups: GroupShape[], answers: AttemptAnswers): Set<number> {
  const answered = new Set<number>();
  for (const group of groups) {
    if (group.mode === "multi_choice") {
      const first = group.questions[0];
      const value = first ? answers[String(first.number)] : undefined;
      const count = Array.isArray(value) ? value.length : 0;
      group.questions.slice(0, count).forEach((q) => answered.add(q.number));
      continue;
    }
    for (const q of group.questions) {
      const value = answers[String(q.number)];
      if (typeof value === "string" && value.trim() !== "") answered.add(q.number);
    }
  }
  return answered;
}

/** Returns a copy with the answer set, or removed when it is empty. */
export function withAnswer(answers: AttemptAnswers, key: string, value: string | string[]): AttemptAnswers {
  const next = { ...answers };
  const empty = Array.isArray(value) ? value.length === 0 : value.trim() === "";
  if (empty) {
    delete next[key];
  } else {
    next[key] = value;
  }
  return next;
}

/** Toggles a letter in a "choose N" answer, never going over N. */
export function toggleLetter(current: string[], letter: string, choose: number): string[] {
  if (current.includes(letter)) return current.filter((l) => l !== letter);
  if (current.length >= choose) return current;
  return [...current, letter].sort();
}

/** The question number whose input holds the answer (first number for "choose N"). */
export function inputNumberFor(groups: GroupShape[], number: number): number {
  for (const group of groups) {
    if (group.questions.some((q) => q.number === number)) {
      return group.mode === "multi_choice" ? (group.questions[0]?.number ?? number) : number;
    }
  }
  return number;
}
