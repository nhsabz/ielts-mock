"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SoundCheck } from "@/components/listening/sound-check";
import { MicCheck } from "@/components/speaking/mic-check";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

type Props = {
  t: Dictionary["start"];
  /** Writing offers Timed (auto-submit) or Untimed instead of Practice / Exam. */
  writingT?: Dictionary["writing"];
  /** Listening adds a sound check and has no timer choice: the audio sets the pace. */
  listeningT?: Dictionary["listening"];
  /** Speaking has one mode and adds a microphone check. */
  speakingT?: Dictionary["speaking"];
  skill: "reading" | "listening" | "writing" | "speaking";
  testId: string;
  durationMin: number;
  action: (formData: FormData) => void | Promise<void>;
};

/** Practice vs Exam, and (for Practice) timer or not. */
export function ModeChooser({ t, writingT, listeningT, speakingT, skill, testId, durationMin, action }: Props) {
  const [mode, setMode] = useState<"practice" | "exam">("practice");
  const [timer, setTimer] = useState<"untimed" | "timed">("untimed");
  const [pending, setPending] = useState(false);
  const [soundOk, setSoundOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const ids = useId();

  return (
    <form action={action} onSubmit={() => setPending(true)} className="flex flex-col gap-6">
      <input type="hidden" name="skill" value={skill} />
      <input type="hidden" name="testId" value={testId} />

      {speakingT ? (
        <>
          <input type="hidden" name="mode" value="practice" />
          <input type="hidden" name="timer" value="untimed" />
          <MicCheck t={speakingT} confirmed={micOk} onConfirmedChange={setMicOk} />
        </>
      ) : writingT ? (
        <fieldset className="flex flex-col gap-2">
          <legend id={`${ids}-mode`} className="mb-2 text-lg font-semibold">
            {t.modeHeading}
          </legend>
          <input type="hidden" name="timer" value="untimed" />
          <RadioGroup
            name="mode"
            value={mode}
            onValueChange={(value) => setMode(value as "practice" | "exam")}
            aria-labelledby={`${ids}-mode`}
          >
            <ModeOption value="exam" title={writingT.timedTitle} hint={format(writingT.timedHint, { n: durationMin })} />
            <ModeOption value="practice" title={writingT.untimedTitle} hint={writingT.untimedHint} />
          </RadioGroup>
        </fieldset>
      ) : (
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
            <ModeOption value="practice" title={t.practice} hint={listeningT?.practiceHint ?? t.practiceHint} />
            <ModeOption value="exam" title={t.exam} hint={listeningT?.examHint ?? format(t.examHint, { n: durationMin })} />
          </RadioGroup>
        </fieldset>
      )}

      {listeningT && <input type="hidden" name="timer" value="untimed" />}

      {!writingT && !listeningT && !speakingT && mode === "practice" && (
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

      {listeningT && <SoundCheck t={listeningT} confirmed={soundOk} onConfirmedChange={setSoundOk} />}

      <Button type="submit" size="lg" disabled={pending || (listeningT !== undefined && !soundOk) || (speakingT !== undefined && !micOk)}>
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
