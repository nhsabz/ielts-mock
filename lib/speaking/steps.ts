import type { CueCard } from "@/lib/content/public";

export type SpeakingPartNo = 1 | 2 | 3;

/** Longest answer allowed per part, in seconds. Recording stops by itself at this point. */
export const MAX_ANSWER_SECONDS: Record<SpeakingPartNo, number> = { 1: 60, 2: 120, 3: 90 };

/** Preparation time before the Part 2 long turn. */
export const PREP_SECONDS = 60;

export type SpeakingStep = {
  partNo: SpeakingPartNo;
  position: number;
  /** The text stored with the recording and shown to the grader. */
  question: string;
  /** Part 2 only: shown as a cue card. */
  cueCard?: CueCard;
  maxSeconds: number;
};

export type SpeakingQuestions = { part1: string[]; part2: CueCard; part3: string[] };

/** The cue card as plain text, for the recording row and the grader. */
export function cueCardText(card: CueCard): string {
  const bullets = card.bullets.map((b) => `- ${b}`).join("\n");
  return [card.topic, bullets ? `You should say:\n${bullets}` : "", card.finalLine].filter(Boolean).join("\n");
}

function cueCardStep(card: CueCard): SpeakingStep {
  return { partNo: 2, position: 0, question: cueCardText(card), cueCard: card, maxSeconds: MAX_ANSWER_SECONDS[2] };
}

/** Every question of a full test (Parts 1-3), or the single cue card of a custom attempt. */
export function speakingSteps(source: SpeakingQuestions | { custom: CueCard }): SpeakingStep[] {
  if ("custom" in source) return [cueCardStep(source.custom)];
  return [
    ...source.part1.map((question, position) => ({ partNo: 1 as const, position, question, maxSeconds: MAX_ANSWER_SECONDS[1] })),
    cueCardStep(source.part2),
    ...source.part3.map((question, position) => ({ partNo: 3 as const, position, question, maxSeconds: MAX_ANSWER_SECONDS[3] })),
  ];
}

/** Stable key of a step, matching the recording's grader id ("p1-0"). */
export function stepKey(step: Pick<SpeakingStep, "partNo" | "position">): string {
  return `p${step.partNo}-${step.position}`;
}

/** Index of the first step without a recording, or the last step when all are recorded. */
export function firstUnrecorded(steps: SpeakingStep[], recorded: Set<string>): number {
  const index = steps.findIndex((s) => !recorded.has(stepKey(s)));
  return index >= 0 ? index : Math.max(0, steps.length - 1);
}

/** Parses the custom cue card form: one bullet per line, blank lines ignored, at most 5. */
export function bulletsFromText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 5);
}
