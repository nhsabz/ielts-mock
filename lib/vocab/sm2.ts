/**
 * SM-2 spaced repetition (SuperMemo 2), with the four buttons most flashcard
 * apps use. "Again" brings the card back today; the others push it further
 * out each time, by the card's ease.
 */

export const RATINGS = ["again", "hard", "good", "easy"] as const;
export type Rating = (typeof RATINGS)[number];

export type CardState = { ease: number; intervalDays: number; repetitions: number };
export type ScheduledCard = CardState & { dueOn: string };

export const NEW_CARD: CardState = { ease: 2.5, intervalDays: 0, repetitions: 0 };

const MIN_EASE = 1.3;
const MAX_EASE = 5;
const MAX_INTERVAL = 3650;
/** SM-2 answer quality (0-5) for each button. */
const QUALITY: Record<Rating, number> = { again: 2, hard: 3, good: 4, easy: 5 };

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The card's next state after a rating given on `today` (YYYY-MM-DD). */
export function schedule(state: CardState, rating: Rating, today: string): ScheduledCard {
  const q = QUALITY[rating];
  const ease = round2(Math.min(MAX_EASE, Math.max(MIN_EASE, state.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))));

  if (rating === "again") {
    return { ease, intervalDays: 0, repetitions: 0, dueOn: today };
  }

  const repetitions = state.repetitions + 1;
  let interval: number;
  if (repetitions === 1) interval = rating === "easy" ? 4 : 1;
  else if (repetitions === 2) interval = rating === "hard" ? 3 : rating === "easy" ? 8 : 6;
  else {
    const previous = Math.max(1, state.intervalDays);
    interval = rating === "hard" ? previous * 1.2 : previous * ease * (rating === "easy" ? 1.3 : 1);
  }
  const intervalDays = Math.min(MAX_INTERVAL, Math.max(1, Math.round(interval)));
  return { ease, intervalDays, repetitions, dueOn: addDays(today, intervalDays) };
}
