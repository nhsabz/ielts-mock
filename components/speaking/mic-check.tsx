"use client";

import { CheckCircle2Icon, MicIcon, SquareIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { LevelMeter } from "@/components/speaking/level-meter";
import { useRecorder, type RecorderError } from "@/components/speaking/use-recorder";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

type Props = {
  t: Dictionary["speaking"];
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
};

const TEST_SECONDS = 5;

export function recorderErrorText(t: Dictionary["speaking"], error: RecorderError): string {
  return error === "denied" ? t.micDenied : error === "unsupported" ? t.micUnsupported : t.micFailed;
}

/** Records a 5-second test and plays it back, before a Speaking test starts. */
export function MicCheck({ t, confirmed, onConfirmedChange }: Props) {
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const recorder = useRecorder(({ wav }) => {
    setPlaybackUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(new Blob([wav.slice()], { type: "audio/wav" }));
    });
  });

  useEffect(
    () => () => {
      if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    },
    [playbackUrl],
  );

  const recording = recorder.status === "recording";

  return (
    <section aria-labelledby="mic-check-heading" className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4">
      <div className="flex items-center gap-2">
        <MicIcon aria-hidden className="size-5 text-primary" />
        <h2 id="mic-check-heading" className="text-lg font-semibold">
          {t.micCheck}
        </h2>
      </div>
      <p className="text-sm text-muted-foreground">{t.micCheckHint}</p>
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[auto_1fr]">
        <Button
          type="button"
          variant="outline"
          onClick={() => (recording ? recorder.stop() : void recorder.start(TEST_SECONDS))}
          disabled={recorder.status === "processing"}
        >
          {recording ? <SquareIcon aria-hidden /> : <MicIcon aria-hidden />}
          {recording ? format(t.testRecording, { n: TEST_SECONDS - recorder.elapsed }) : t.recordTest}
        </Button>
        <LevelMeter label={t.inputLevel} level={recorder.level} active={recording} />
      </div>
      {recorder.error && (
        <p role="alert" className="text-sm text-destructive">
          {recorderErrorText(t, recorder.error)}
        </p>
      )}
      {playbackUrl && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">{t.listenBack}</p>
          <audio controls src={playbackUrl} className="w-full" aria-label={t.listenBack} data-testid="mic-check-playback" />
        </div>
      )}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 has-checked:border-primary has-disabled:cursor-not-allowed has-disabled:opacity-60">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={!playbackUrl}
          onChange={(e) => onConfirmedChange(e.target.checked)}
          className="size-4 accent-primary"
        />
        <span className="font-medium">{t.canHearRecording}</span>
        {confirmed && <CheckCircle2Icon aria-hidden className="ml-auto size-5 text-green-700 dark:text-green-400" />}
      </label>
    </section>
  );
}
