"use client";

import { CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, MicIcon, RotateCcwIcon, SquareIcon, Volume2Icon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { saveSpeakingAnswer, submitSpeakingAttempt } from "@/app/attempts/speaking-actions";
import { recorderErrorText } from "@/components/speaking/mic-check";
import { LevelMeter } from "@/components/speaking/level-meter";
import { QuestionCard } from "@/components/speaking/question-card";
import { useReadAloud } from "@/components/speaking/use-read-aloud";
import { useRecorder, type Recording } from "@/components/speaking/use-recorder";
import { SubmitDialog } from "@/components/test/submit-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { formatClock } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { PREP_SECONDS, firstUnrecorded, stepKey, type SpeakingStep } from "@/lib/speaking/steps";

export type SavedAnswer = { key: string; url: string; durationSec: number };

type Props = {
  t: Dictionary["speaking"];
  testT: Dictionary["test"];
  title: string;
  attemptId: string;
  steps: SpeakingStep[];
  saved: SavedAnswer[];
};

type Answer = { url: string; durationSec: number };
type Upload = { key: string; status: "saving" | "error"; recording: Recording };

function spokenText(step: SpeakingStep): string {
  if (!step.cueCard) return step.question;
  return [step.cueCard.topic, ...step.cueCard.bullets, step.cueCard.finalLine].join(". ");
}

function prepFor(step: SpeakingStep | undefined, answers: Map<string, Answer>): number | null {
  return step?.partNo === 2 && !answers.has(stepKey(step)) ? Date.now() + PREP_SECONDS * 1000 : null;
}

/** One question at a time: listen, record, play back, then move on. */
export function SpeakingTest({ t, testT, title, attemptId, steps, saved }: Props) {
  const [answers, setAnswers] = useState(() => new Map(saved.map((s) => [s.key, { url: s.url, durationSec: s.durationSec }])));
  const [index, setIndex] = useState(() => firstUnrecorded(steps, new Set(saved.map((s) => s.key))));
  const [prepEndsAt, setPrepEndsAt] = useState<number | null>(() => prepFor(steps[index], answers));
  const [now, setNow] = useState(() => Date.now());
  const [upload, setUpload] = useState<Upload | null>(null);
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const readAloud = useReadAloud();
  const step = steps[index];
  const key = step ? stepKey(step) : "";

  const send = useCallback(
    async (target: string, recording: Recording) => {
      const [partNo, position] = target.slice(1).split("-");
      setUpload({ key: target, status: "saving", recording });
      const form = new FormData();
      form.set("attemptId", attemptId);
      form.set("partNo", partNo ?? "");
      form.set("position", position ?? "");
      form.set("audio", new Blob([recording.wav.slice()], { type: "audio/wav" }), `${target}.wav`);
      try {
        const result = await saveSpeakingAnswer(form);
        if (!result.ok) throw new Error(result.error);
        const url = URL.createObjectURL(new Blob([recording.wav.slice()], { type: "audio/wav" }));
        setAnswers((current) => new Map(current).set(target, { url, durationSec: result.durationSec }));
        setUpload(null);
      } catch {
        setUpload({ key: target, status: "error", recording });
      }
    },
    [attemptId],
  );

  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);
  const recorder = useRecorder((recording) => void send(keyRef.current, recording));
  const recording = recorder.status === "recording";
  const busy = recording || recorder.status === "processing" || upload?.status === "saving";

  const startRecording = useCallback(() => {
    if (!step) return;
    readAloud.cancel();
    setPrepEndsAt(null);
    void recorder.start(step.maxSeconds);
  }, [readAloud, recorder, step]);

  // Part 2 preparation countdown; recording starts by itself when it ends.
  useEffect(() => {
    if (prepEndsAt === null) return;
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= prepEndsAt) startRecording();
    }, 250);
    return () => window.clearInterval(id);
  }, [prepEndsAt, startRecording]);

  // The examiner reads each new question.
  const { enabled: readEnabled, speak } = readAloud;
  useEffect(() => {
    if (readEnabled && step) speak(spokenText(step));
  }, [readEnabled, speak, step]);

  const goTo = (next: number) => {
    if (busy || next < 0 || next >= steps.length) return;
    setIndex(next);
    setNotes("");
    setPrepEndsAt(prepFor(steps[next], answers));
    setNow(Date.now());
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(false);
    try {
      const result = await submitSpeakingAttempt({ attemptId });
      if (result && !result.ok) throw new Error(result.error);
    } catch {
      setSubmitting(false);
      setSubmitError(true);
    }
  };

  if (!step) return null;
  const answer = answers.get(key);
  const uploadHere = upload?.key === key ? upload : null;
  const prepLeft = prepEndsAt === null ? null : Math.max(0, Math.ceil((prepEndsAt - now) / 1000));
  const done = answers.size;
  const missing = steps.length - done;
  const last = index === steps.length - 1;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-4 py-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h1>
        <Button type="button" variant={missing === 0 ? "default" : "outline"} onClick={() => setConfirmOpen(true)} disabled={busy || submitting}>
          {submitting ? testT.submitting : t.finish}
        </Button>
      </header>

      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {format(t.progress, { n: index + 1, total: steps.length })} · {format(t.recordedCount, { n: done })}
        </p>
        <Progress value={(done / steps.length) * 100} aria-label={format(t.recordedCount, { n: done })} />
      </div>

      {submitError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {testT.submitFailed}
        </p>
      )}

      <main className="flex flex-col gap-5">
        <QuestionCard t={t} step={step} />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {readAloud.supported && (
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => readAloud.speak(spokenText(step))}>
                <Volume2Icon aria-hidden />
                {t.listenQuestion}
              </Button>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={readAloud.enabled}
                  onChange={(e) => readAloud.toggle(e.target.checked)}
                  className="size-4 accent-primary"
                />
                {t.readAloud}
              </label>
            </>
          )}
        </div>

        {prepLeft !== null && !recording && (
          <section aria-labelledby="prep-heading" className="flex flex-col gap-3 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 id="prep-heading" className="font-semibold">
                {t.prepTitle}
              </h3>
              <span className="text-2xl font-bold tabular-nums" data-testid="prep-timer">
                {formatClock(prepLeft)}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{t.prepHint}</p>
            <label htmlFor="prep-notes" className="text-sm font-medium">
              {t.prepNotes}
            </label>
            <Textarea id="prep-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 1000))} />
            <Button type="button" onClick={startRecording}>
              <MicIcon aria-hidden />
              {t.startNow}
            </Button>
          </section>
        )}

        {prepLeft === null && (
          <section aria-label={t.yourAnswer} className="flex flex-col gap-3 rounded-xl border p-4">
            {recording ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-medium text-destructive">
                    <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-destructive" />
                    {t.recording}
                  </p>
                  <span className="tabular-nums text-muted-foreground" data-testid="record-clock">
                    {formatClock(recorder.elapsed)} / {formatClock(step.maxSeconds)}
                  </span>
                </div>
                <LevelMeter label={t.inputLevel} level={recorder.level} active />
                <Button type="button" variant="destructive" onClick={recorder.stop} className="min-h-11">
                  <SquareIcon aria-hidden />
                  {t.stop}
                </Button>
              </>
            ) : recorder.status === "processing" || uploadHere?.status === "saving" ? (
              <p role="status">{t.saving}</p>
            ) : uploadHere?.status === "error" ? (
              <div className="flex flex-col gap-2">
                <p role="alert" className="text-sm text-destructive">
                  {t.saveFailed}
                </p>
                <Button type="button" onClick={() => void send(key, uploadHere.recording)}>
                  {t.tryAgain}
                </Button>
              </div>
            ) : answer ? (
              <div className="flex flex-col gap-3">
                <p className="flex items-center gap-2 font-medium text-green-700 dark:text-green-400">
                  <CheckCircle2Icon aria-hidden className="size-5" />
                  {format(t.saved, { time: formatClock(answer.durationSec) })}
                </p>
                <audio controls src={answer.url} className="w-full" aria-label={t.playAnswer} data-testid="answer-playback" />
                <Button type="button" variant="outline" onClick={startRecording}>
                  <RotateCcwIcon aria-hidden />
                  {t.recordAgain}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-2">
                <Button type="button" onClick={startRecording} className="size-16 rounded-full" aria-label={t.record}>
                  <MicIcon aria-hidden className="size-7" />
                </Button>
                <p className="text-sm text-muted-foreground">{format(t.recordHint, { n: step.maxSeconds })}</p>
              </div>
            )}
            {recorder.error && (
              <p role="alert" className="text-sm text-destructive">
                {recorderErrorText(t, recorder.error)}
              </p>
            )}
          </section>
        )}
      </main>

      <nav aria-label={t.questionNav} className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
        <Button type="button" variant="outline" onClick={() => goTo(index - 1)} disabled={busy || index === 0}>
          <ChevronLeftIcon aria-hidden />
          {t.previous}
        </Button>
        {last ? (
          <Button type="button" onClick={() => setConfirmOpen(true)} disabled={busy || submitting}>
            {t.finish}
          </Button>
        ) : (
          <Button type="button" variant={answer ? "default" : "outline"} onClick={() => goTo(index + 1)} disabled={busy}>
            {answer ? t.next : t.skip}
            <ChevronRightIcon aria-hidden />
          </Button>
        )}
      </nav>

      <SubmitDialog
        t={testT}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t.confirmTitle}
        summary={format(t.confirmBody, { n: done, total: steps.length })}
        warnings={missing > 0 ? [format(t.missingWarning, { n: missing })] : []}
        submitting={submitting}
        onConfirm={() => void submit()}
      />
    </div>
  );
}
