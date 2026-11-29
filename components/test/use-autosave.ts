"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveProgress } from "@/app/attempts/actions";
import { clearBackup, writeBackup } from "@/lib/attempts/backup";
import type { AttemptAnswers, AttemptState } from "@/lib/attempts/types";

export { readBackup } from "@/lib/attempts/backup";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

const SAVE_EVERY_MS = 10_000;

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
    if (!stopped.current) writeBackup(attemptId, { answers, state });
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
    writeBackup(attemptId, latest.current);
  }, [attemptId]);

  return { status, flush, stop, resume };
}
