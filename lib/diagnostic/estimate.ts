import type { Attempt } from "@/lib/attempts/types";
import type { DiagnosticSet, GrammarArea } from "@/lib/content/diagnostic-schema";
import type { QuestionGroupType } from "@/lib/content/schema";
import { roundBand } from "@/lib/grading/bands";
import { SKILLS, type Skill } from "@/lib/skills";
import type { Diagnostic, DiagnosticSection, GrammarResult } from "./types";

/**
 * Turns diagnostic sections into band ranges and weak areas. A diagnostic is
 * short, so every band is shown as a range rather than a single number.
 */

export type BandRange = { low: number; mid: number; high: number };
/** "ungraded": submitted but too short to grade (under 20 words or 20 seconds of speech). */
export type SectionStatus = "todo" | "in_progress" | "grading" | "ungraded" | "done";
export type SkillEstimate = { status: SectionStatus; range: BandRange | null };

/** Grammar answers marked on the server. */
export function markGrammar(set: Pick<DiagnosticSet, "grammar">, answers: Record<string, string>) {
  const byArea: GrammarResult["byArea"] = {};
  const questions = set.grammar.map((q) => {
    const answer = answers[String(q.number)] ?? null;
    const correct = answer === q.answer;
    const area = (byArea[q.area] ??= { correct: 0, total: 0 });
    area.total += 1;
    if (correct) area.correct += 1;
    return { number: q.number, answer, correct };
  });
  const score = questions.filter((q) => q.correct).length;
  return { score, total: questions.length, result: { byArea, questions } satisfies GrammarResult };
}

function clampBand(value: number): number {
  return Math.min(9, Math.max(0, value));
}

function rangeAround(band: number, halfWidth: number): BandRange {
  return { low: clampBand(band - halfWidth), mid: band, high: clampBand(band + halfWidth) };
}

/**
 * Reading/Listening: the scaled band of the short test, ±1 band when there are
 * fewer than 20 questions (±0.5 otherwise). Writing/Speaking: the AI band ±0.5.
 */
export function skillEstimate(attempt: Attempt | null, tooShort = false): SkillEstimate {
  if (!attempt) return { status: "todo", range: null };
  if (!attempt.submittedAt) return { status: "in_progress", range: null };
  if (attempt.band === null) return { status: tooShort ? "ungraded" : "grading", range: null };
  if (attempt.skill === "reading" || attempt.skill === "listening") {
    const halfWidth = (attempt.totalQuestions ?? 0) >= 20 ? 0.5 : 1;
    return { status: "done", range: rangeAround(attempt.band, halfWidth) };
  }
  return { status: "done", range: rangeAround(attempt.band, 0.5) };
}

export function skillEstimates(
  attempts: Record<Skill, Attempt | null>,
  tooShort: ReadonlySet<Skill> = new Set(),
): Record<Skill, SkillEstimate> {
  return Object.fromEntries(SKILLS.map((skill) => [skill, skillEstimate(attempts[skill], tooShort.has(skill))])) as Record<
    Skill,
    SkillEstimate
  >;
}

/** A section the student has handed in, whether or not it has a band yet. */
export function isSubmitted(status: SectionStatus): boolean {
  return status === "done" || status === "grading" || status === "ungraded";
}

export function sectionStatuses(
  diagnostic: Pick<Diagnostic, "grammar">,
  estimates: Record<Skill, SkillEstimate>,
): Record<DiagnosticSection, SectionStatus> {
  return {
    grammar: diagnostic.grammar ? "done" : "todo",
    reading: estimates.reading.status,
    listening: estimates.listening.status,
    writing: estimates.writing.status,
    speaking: estimates.speaking.status,
  };
}

/** Every section submitted (Writing and Speaking may still be grading). */
export function allSubmitted(statuses: Record<DiagnosticSection, SectionStatus>): boolean {
  return Object.values(statuses).every(isSubmitted);
}

/** The next section to take, or null when all are submitted. */
export function nextSection(statuses: Record<DiagnosticSection, SectionStatus>): DiagnosticSection | null {
  const order: DiagnosticSection[] = ["grammar", "reading", "listening", "writing", "speaking"];
  return order.find((s) => statuses[s] === "todo" || statuses[s] === "in_progress") ?? null;
}

/** The overall range, once all four skills have a band. Rounded the official way. */
export function overallRange(estimates: Record<Skill, SkillEstimate>): BandRange | null {
  const ranges = SKILLS.map((s) => estimates[s].range);
  if (ranges.some((r) => r === null)) return null;
  const average = (pick: (r: BandRange) => number) =>
    roundBand(ranges.reduce((sum, r) => sum + pick(r as BandRange), 0) / ranges.length);
  return { low: average((r) => r.low), mid: average((r) => r.mid), high: average((r) => r.high) };
}

export type WeakArea =
  | { kind: "skill"; skill: Skill; band: number; gap: number }
  | { kind: "grammar"; area: GrammarArea; correct: number; total: number }
  | { kind: "questionType"; skill: "reading" | "listening"; type: QuestionGroupType; correct: number; total: number };

/** A grammar area below this share counts as weak. */
export const GRAMMAR_WEAK_BELOW = 0.7;
/** A question type below this share (with at least 2 questions) counts as weak. */
export const TYPE_WEAK_BELOW = 0.6;

/**
 * Weak areas, most important first: skills furthest below the target band,
 * then grammar/vocabulary, then Reading/Listening question types.
 */
export function weakAreas(input: {
  estimates: Record<Skill, SkillEstimate>;
  grammar: GrammarResult | null;
  attempts: Partial<Record<Skill, Attempt | null>>;
  targetBand: number;
}): WeakArea[] {
  const skills = SKILLS.flatMap((skill) => {
    const range = input.estimates[skill].range;
    if (!range || range.mid >= input.targetBand) return [];
    return [{ kind: "skill" as const, skill, band: range.mid, gap: input.targetBand - range.mid }];
  }).sort((a, b) => b.gap - a.gap);

  const grammar: WeakArea[] = Object.entries(input.grammar?.byArea ?? {}).flatMap(([area, score]) =>
    score.total > 0 && score.correct / score.total < GRAMMAR_WEAK_BELOW
      ? [{ kind: "grammar" as const, area: area as GrammarArea, correct: score.correct, total: score.total }]
      : [],
  );

  const types: WeakArea[] = (["reading", "listening"] as const).flatMap((skill) =>
    (input.attempts[skill]?.result?.byType ?? []).flatMap((row) =>
      row.total >= 2 && row.correct / row.total < TYPE_WEAK_BELOW
        ? [{ kind: "questionType" as const, skill, type: row.key as QuestionGroupType, correct: row.correct, total: row.total }]
        : [],
    ),
  );

  return [...skills, ...grammar, ...types];
}
