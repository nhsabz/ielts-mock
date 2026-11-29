"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveProgress } from "@/app/attempts/actions";
import {
  answersSchema,
  attemptStateSchema,
  type AttemptAnswers,
  type AttemptState,
} from "@/lib/attempts/types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

const SAVE_EVERY_MS = 10_000;

function backupKey(attemptId: string) {
  return `ielts-attempt:${attemptId}`;
}

/** The copy kept on this device, if any. It is never older than the last server save. */
export function readBackup(attemptId: string): { answers: AttemptAnswers; state: AttemptState } | null {
  try {
    const raw = window.localStorage.getItem(backupKey(attemptId));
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

export function clearBackup(attemptId: string) {
  try {
    window.localStorage.removeItem(backupKey(attemptId));
  } catch {
    // Storage can be blocked (private mode); nothing to clear then.
  }
}

/**
 * Keeps a copy on the device after every change and saves to the server every
 * 10 seconds and when the page is hidden.
 */
export function useAutosave(attemptId: string, answers: AttemptAnswers, state: AttemptState) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const latest = useRef({ answers, state });
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const stopped = useRef(false);

  useEffect(() => {
    latest.current = { answers, state };
    dirty.current = true;
    if (stopped.current) return;
    try {
      window.localStorage.setItem(backupKey(attemptId), JSON.stringify({ answers, state }));
    } catch {
      // Storage full or blocked; the server save still runs.
    }
  }, [attemptId, answers, state]);

  const flush = useCallback(async () => {
    if (stopped.current || inFlight.current || !dirty.current) return;
    dirty.current = false;
    inFlight.current = true;
    setStatus("saving");
    try {
      const result = await saveProgress({ attemptId, ...latest.current });
      if (!result.ok) dirty.current = true;
      if (!stopped.current) setStatus(result.ok ? "saved" : "error");
    } catch {
      dirty.current = true;
      if (!stopped.current) setStatus("error");
    } finally {
      inFlight.current = false;
    }
  }, [attemptId]);

  useEffect(() => {
    const id = window.setInterval(() => void flush(), SAVE_EVERY_MS);
    const onHidden = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onHidden);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onHidden);
    };
  }, [flush]);

  /** Stops saving (after submit) and removes the device copy. */
  const stop = useCallback(() => {
    stopped.current = true;
    clearBackup(attemptId);
  }, [attemptId]);

  /** Starts saving again, e.g. when a submit failed. */
  const resume = useCallback(() => {
    stopped.current = false;
    dirty.current = true;
    try {
      window.localStorage.setItem(backupKey(attemptId), JSON.stringify(latest.current));
    } catch {
      // See above.
    }
  }, [attemptId]);

  return { status, flush, stop, resume };
}
