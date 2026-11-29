"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

type Props = {
  t: Dictionary["start"];
  skill: "reading" | "writing";
  testId: string;
  durationMin: number;
  action: (formData: FormData) => void | Promise<void>;
};

/** Practice vs Exam, and (for Practice) timer or not. */
export function ModeChooser({ t, skill, testId, durationMin, action }: Props) {
  const [mode, setMode] = useState<"practice" | "exam">("practice");
  const [timer, setTimer] = useState<"untimed" | "timed">("untimed");
  const [pending, setPending] = useState(false);
  const ids = useId();

  return (
    <form action={action} onSubmit={() => setPending(true)} className="flex flex-col gap-6">
      <input type="hidden" name="skill" value={skill} />
      <input type="hidden" name="testId" value={testId} />

      <fieldset className="flex flex-col gap-2">
        <legend id={`${ids}-mode`} className="mb-2 text-lg font-semibold">
          {t.modeHeading}
        </legend>
        <RadioGroup
          name="mode"
          value={mode}
          onValueChange={(value) => setMode(value as "practice" | "exam")}
          aria-labelledby={`${ids}-mode`}
        >
          <ModeOption value="practice" title={t.practice} hint={t.practiceHint} />
          <ModeOption value="exam" title={t.exam} hint={format(t.examHint, { n: durationMin })} />
        </RadioGroup>
      </fieldset>

      {mode === "practice" && (
        <fieldset className="flex flex-col gap-2">
          <legend id={`${ids}-timer`} className="mb-2 text-sm font-medium">
            {t.timer}
          </legend>
          <RadioGroup
            name="timer"
            value={timer}
            onValueChange={(value) => setTimer(value as "untimed" | "timed")}
            aria-labelledby={`${ids}-timer`}
          >
            <ModeOption value="untimed" title={t.untimed} />
            <ModeOption value="timed" title={format(t.timed, { n: durationMin })} />
          </RadioGroup>
        </fieldset>
      )}

      <Button type="submit" size="lg" disabled={pending}>
        {t.begin}
      </Button>
    </form>
  );
}

function ModeOption({ value, title, hint }: { value: string; title: string; hint?: string }) {
  return (
    <Label className="min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 font-normal has-data-checked:border-primary">
      <RadioGroupItem value={value} className="mt-0.5" />
      <span className="flex flex-col gap-1">
        <span className="font-medium">{title}</span>
        {hint && <span className="text-sm leading-snug text-muted-foreground">{hint}</span>}
      </span>
    </Label>
  );
}
