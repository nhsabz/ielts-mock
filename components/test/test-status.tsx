"use client";

import { cn } from "cn";
import type { SaveStatus } from "@/components/test/use-autosave";
import { formatClock } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";

type ClockProps = {
  t: Dictionary["test"];
  elapsed: number;
  remaining: number | null;
};

/** Countdown when there is a limit, stopwatch otherwise. Turns red in the last 5 minutes. */
export function TestClock({ t, elapsed, remaining }: ClockProps) {
  const counting = remaining !== null;
  const overtime = counting && remaining <= 0;
  const urgent = counting && remaining > 0 && remaining <= 300;
  const label = counting ? (overtime ? t.overtime : t.timeLeft) : t.elapsed;
  const value = counting ? formatClock(overtime ? -remaining : remaining) : formatClock(elapsed);

  return (
    <p
      className={cn(
        "flex flex-col items-end text-right leading-tight tabular-nums",
        (urgent || overtime) && "text-destructive",
      )}
    >
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold" data-testid="test-clock">
        {overtime ? `+${value}` : value}
      </span>
    </p>
  );
}

export function SaveIndicator({ t, status }: { t: Dictionary["test"]; status: SaveStatus }) {
  const text = status === "saving" ? t.saving : status === "saved" ? t.saved : status === "error" ? t.saveFailed : "";
  return (
    <p role="status" aria-live="polite" className={cn("text-xs", status === "error" ? "text-destructive" : "text-muted-foreground")}>
      {text}
    </p>
  );
}
