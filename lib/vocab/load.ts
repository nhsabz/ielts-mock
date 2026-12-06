import "server-only";
import type { AuthUser } from "@/lib/auth/session";
import { getCards, getDeck, getProgress, listOwnWords } from "@/lib/db/vocab";
import { buildQueue } from "./queue";
import type { VocabCard } from "./types";

/** "mine" = the student's saved words; a deck id = that deck; null = everything due. */
export type ReviewScope = { kind: "all" } | { kind: "mine" } | { kind: "deck"; id: string };

export function parseScope(value: string | string[] | undefined): ReviewScope {
  if (typeof value !== "string" || value === "") return { kind: "all" };
  if (value === "mine") return { kind: "mine" };
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? { kind: "deck", id: value } : { kind: "all" };
}

/** The cards for one session, or null if the deck doesn't exist. */
export async function loadSession(user: AuthUser, scope: ReviewScope, today: string): Promise<{ title: string | null; cards: VocabCard[] } | null> {
  const progress = await getProgress(user);
  if (scope.kind === "deck") {
    const deck = await getDeck(scope.id);
    if (!deck) return null;
    return { title: deck.deck.title, cards: buildQueue(deck.cards, progress, today) };
  }
  if (scope.kind === "mine") {
    return { title: null, cards: buildQueue(await listOwnWords(user), progress, today) };
  }
  const dueIds = [...progress.values()].filter((p) => p.dueOn <= today).map((p) => p.cardId);
  return { title: null, cards: buildQueue(await getCards(user, dueIds), progress, today, 0) };
}
