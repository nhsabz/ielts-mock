import { answersSchema, attemptStateSchema, type AttemptAnswers, type AttemptState } from "./types";

/**
 * A copy of the answers kept in the browser's localStorage after every change,
 * so nothing is lost if the connection drops between server autosaves.
 */
export type AttemptBackup = { answers: AttemptAnswers; state: AttemptState };

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export function backupKey(attemptId: string) {
  return `ielts-attempt:${attemptId}`;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The saved copy, or null if there is none or it is not valid. */
export function readBackup(attemptId: string, store: Storage | null = storage()): AttemptBackup | null {
  try {
    const raw = store?.getItem(backupKey(attemptId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const answers = answersSchema.safeParse((value as Record<string, unknown>).answers);
    const state = attemptStateSchema.safeParse((value as Record<string, unknown>).state);
    return answers.success && state.success ? { answers: answers.data, state: state.data } : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses (storage full or blocked). */
export function writeBackup(attemptId: string, backup: AttemptBackup, store: Storage | null = storage()): boolean {
  try {
    if (!store) return false;
    store.setItem(backupKey(attemptId), JSON.stringify(backup));
    return true;
  } catch {
    return false;
  }
}

export function clearBackup(attemptId: string, store: Storage | null = storage()) {
  try {
    store?.removeItem(backupKey(attemptId));
  } catch {
    // Blocked storage has nothing to clear.
  }
}
