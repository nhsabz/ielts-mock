"use client";

import { useActionState } from "react";
import { saveGoalsAction, type GoalsState } from "@/app/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/lib/i18n";
import type { Goals } from "@/lib/progress/goals";

const FIELDS = [
  { key: "minutes", min: 5, max: 300 },
  { key: "questions", min: 0, max: 500 },
  { key: "tasks", min: 0, max: 10 },
] as const;

/** Daily goals: practice minutes, questions answered and study tasks. */
export function GoalsForm({ ts, goals }: { ts: Dictionary["settings"]; goals: Goals }) {
  const [state, action, pending] = useActionState<GoalsState, FormData>(saveGoalsAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {FIELDS.map(({ key, min, max }) => (
          <div key={key} className="flex flex-col gap-2">
            <Label htmlFor={`goal-${key}`}>{ts.goalLabels[key]}</Label>
            <Input
              id={`goal-${key}`}
              name={key}
              type="number"
              inputMode="numeric"
              required
              min={min}
              max={max}
              step={1}
              defaultValue={goals[key]}
            />
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{ts.goalsHint}</p>
      {state.status === "saved" && (
        <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          {ts.goalsSaved}
        </p>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {ts.goalsError}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={pending}>
        {ts.saveGoals}
      </Button>
    </form>
  );
}
