"use client";

import { useEffect, useRef, useState } from "react";

type Options = {
  startedAt: string;
  /** Server time when the page was rendered, so a wrong device clock doesn't matter. */
  serverNow: number;
  /** Time limit in seconds, or null for a stopwatch. */
  limitSec: number | null;
  onTimeUp?: () => void;
};

/** Ticks once a second. Calls onTimeUp once when the limit is reached. */
export function useTestClock({ startedAt, serverNow, limitSec, onTimeUp }: Options) {
  const [offset] = useState(() => serverNow - Date.now());
  const [elapsed, setElapsed] = useState(() => secondsSince(startedAt, offset));
  const fired = useRef(false);
  const timeUp = useRef(onTimeUp);

  useEffect(() => {
    timeUp.current = onTimeUp;
  });

  useEffect(() => {
    const tick = () => {
      const seconds = secondsSince(startedAt, offset);
      setElapsed(seconds);
      if (limitSec !== null && seconds >= limitSec && !fired.current) {
        fired.current = true;
        timeUp.current?.();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt, offset, limitSec]);

  return { elapsed, remaining: limitSec === null ? null : limitSec - elapsed };
}

function secondsSince(startedAt: string, offset: number): number {
  return Math.max(0, Math.floor((Date.now() + offset - Date.parse(startedAt)) / 1000));
}
