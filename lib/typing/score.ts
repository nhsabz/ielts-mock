/** Words in Writing Task 1 (150) and Task 2 (250) together: what a student types in the 60 minutes. */
export const WRITING_WORDS = 400;

export type CharState = "correct" | "wrong" | "pending";

export type TypingStats = {
  /** Words per minute, counting only correctly typed characters (5 characters = 1 word). */
  wpm: number;
  /** Share of typed characters that are correct, 0–100; null before anything is typed. */
  accuracy: number | null;
  correct: number;
  errors: number;
};

/** How each character of the text looks: typed correctly, typed wrongly, or not typed yet. */
export function charStates(target: string, typed: string): CharState[] {
  return [...target].map((char, i) => (i >= typed.length ? "pending" : typed[i] === char ? "correct" : "wrong"));
}

export function typingStats(target: string, typed: string, elapsedMs: number): TypingStats {
  const length = Math.min(typed.length, target.length);
  let correct = 0;
  for (let i = 0; i < length; i++) if (typed[i] === target[i]) correct++;
  const minutes = elapsedMs / 60_000;
  return {
    wpm: minutes > 0 ? Math.round(correct / 5 / minutes) : 0,
    accuracy: length > 0 ? Math.round((correct / length) * 1000) / 10 : null,
    correct,
    errors: length - correct,
  };
}

/** Minutes needed just to type both Writing tasks at this speed; null when there's no speed yet. */
export function writingTypingMinutes(wpm: number): number | null {
  return wpm > 0 ? Math.ceil(WRITING_WORDS / wpm) : null;
}

export type SpeedLevel = "slow" | "enough" | "fast";

/** Below 25 WPM, typing 400 words takes over 16 of the 60 minutes, leaving little time to plan and check. */
export function speedLevel(wpm: number): SpeedLevel {
  if (wpm < 25) return "slow";
  if (wpm < 40) return "enough";
  return "fast";
}
