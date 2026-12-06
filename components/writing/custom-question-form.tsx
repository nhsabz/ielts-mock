"use client";

import { useActionState, useState } from "react";
import { startCustomWriting, type CustomQuestionState } from "@/app/attempts/writing-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type { Dictionary } from "@/lib/i18n";

/** Paste your own Task 1 / Task 2 question (and a chart for Task 1). */
export function CustomQuestionForm({ tw }: { tw: Dictionary["writing"] }) {
  const [state, action, pending] = useActionState<CustomQuestionState, FormData>(startCustomWriting, {});
  const [taskNo, setTaskNo] = useState<"1" | "2">("2");
  const error = state.error ? tw.errors[state.error] : null;

  return (
    <form action={action} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend id="custom-task" className="mb-2 font-medium">
          {tw.taskChoice}
        </legend>
        <RadioGroup
          name="taskNo"
          value={taskNo}
          onValueChange={(value) => setTaskNo(value as "1" | "2")}
          aria-labelledby="custom-task"
        >
          {(["1", "2"] as const).map((n) => (
            <Label key={n} className="min-h-11 cursor-pointer gap-3 rounded-lg border px-3 py-3 font-normal has-data-checked:border-primary">
              <RadioGroupItem value={n} />
              {n === "1" ? tw.task1Option : tw.task2Option}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="custom-prompt">{tw.promptLabel}</Label>
        <Textarea
          id="custom-prompt"
          name="prompt"
          required
          minLength={20}
          maxLength={5000}
          rows={6}
          aria-describedby="custom-prompt-hint"
        />
        <p id="custom-prompt-hint" className="text-sm text-muted-foreground">
          {tw.promptHint}
        </p>
      </div>

      {taskNo === "1" && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="custom-image">{tw.imageLabel}</Label>
          <Input
            id="custom-image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-describedby="custom-image-hint"
          />
          <p id="custom-image-hint" className="text-sm text-muted-foreground">
            {tw.imageHint}
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? tw.starting : tw.start}
      </Button>
    </form>
  );
}
