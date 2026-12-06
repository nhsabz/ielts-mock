import { CheckCircle2 } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import type { Goals } from "@/lib/progress/goals";

const KEYS = ["minutes", "questions", "tasks"] as const;

/** Today's progress towards each daily goal. A goal of 0 is switched off. */
export function GoalBars({ t, goals, done }: { t: Dictionary["motivation"]; goals: Goals; done: Goals }) {
  const shown = KEYS.filter((key) => goals[key] > 0);
  return (
    <ul className="flex flex-col gap-3" data-testid="goal-bars">
      {shown.map((key) => {
        const met = done[key] >= goals[key];
        const id = `goal-${key}`;
        return (
          <li key={key} className="flex flex-col gap-1" data-testid={id}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span id={id} className="font-medium">
                {t.goalNames[key]}
              </span>
              <span className="flex items-center gap-1 tabular-nums">
                {met && <CheckCircle2 aria-label={t.goalMet} className="size-4 text-emerald-600" />}
                {format(t.goalProgress, { done: done[key], goal: goals[key] })}
              </span>
            </div>
            <div
              role="progressbar"
              aria-labelledby={id}
              aria-valuemin={0}
              aria-valuemax={goals[key]}
              aria-valuenow={Math.min(done[key], goals[key])}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className={`h-full rounded-full ${met ? "bg-emerald-600" : "bg-primary"}`}
                style={{ width: `${Math.min(100, (done[key] / goals[key]) * 100)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
