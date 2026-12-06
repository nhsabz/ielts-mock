import type { ReviewState, VocabCard } from "./types";

/** New cards shown in one session, so learning stays manageable. */
export const NEW_PER_SESSION = 10;
/** The most cards in one session. */
export const MAX_SESSION = 50;

/** Due cards first (most overdue first), then up to `newLimit` cards never seen. */
export function buildQueue(
  cards: VocabCard[],
  progress: ReadonlyMap<string, ReviewState>,
  today: string,
  newLimit = NEW_PER_SESSION,
): VocabCard[] {
  const due = cards
    .filter((c) => {
      const p = progress.get(c.id);
      return p !== undefined && p.dueOn <= today;
    })
    .sort((a, b) => (progress.get(a.id)?.dueOn ?? "").localeCompare(progress.get(b.id)?.dueOn ?? ""));
  const fresh = cards.filter((c) => !progress.has(c.id)).slice(0, newLimit);
  return [...due, ...fresh].slice(0, MAX_SESSION);
}

export type DeckStats = { total: number; started: number; due: number };

export function deckStats(cardIds: string[], progress: ReadonlyMap<string, ReviewState>, today: string): DeckStats {
  let started = 0;
  let due = 0;
  for (const id of cardIds) {
    const p = progress.get(id);
    if (!p) continue;
    started += 1;
    if (p.dueOn <= today) due += 1;
  }
  return { total: cardIds.length, started, due };
}

/** Cards due today or earlier, across all decks and saved words. */
export function dueCount(progress: ReadonlyMap<string, ReviewState>, today: string): number {
  let due = 0;
  for (const p of progress.values()) if (p.dueOn <= today) due += 1;
  return due;
}
