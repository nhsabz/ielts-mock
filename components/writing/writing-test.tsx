"use client";

import { CheckIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { submitWritingAttempt } from "@/app/attempts/writing-actions";
import { SubmitDialog } from "@/components/test/submit-dialog";
import { FullScreenButton } from "@/components/test/full-screen-button";
import { SaveIndicator, TestClock } from "@/components/test/test-status";
import { readBackup, useAutosave } from "@/components/test/use-autosave";
import { useTestClock } from "@/components/test/use-test-clock";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AttemptAnswers, AttemptState } from "@/lib/attempts/types";
import { formatClock } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { withAnswer } from "@/lib/reading/answers";
import { countWords, wordProgress } from "@/lib/writing/word-count";
import type { WritingTask } from "@/lib/writing/tasks";

export type WritingAttemptView = {
  id: string;
  timed: boolean;
  durationMin: number | null;
  startedAt: string;
  answers: AttemptAnswers;
  state: AttemptState;
};

type Props = {
  t: Dictionary["test"];
  tw: Dictionary["writing"];
  title: string;
  tasks: WritingTask[];
  attempt: WritingAttemptView;
  serverNow: number;
};

const ESSAY_MAX = 20_000;

/** Writing test screen: task tabs, prompt beside the answer box, live word count. */
export function WritingTest({ t, tw, title, tasks, attempt, serverNow }: Props) {
  const [initial] = useState(() => readBackup(attempt.id) ?? { answers: attempt.answers, state: attempt.state });
  const [answers, setAnswers] = useState<AttemptAnswers>(initial.answers);
  const [active, setActive] = useState(0);
  const [pane, setPane] = useState<"question" | "answer">("question");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [timeUp, setTimeUp] = useState(false);

  // The custom-question prompt lives in state; keep it so autosave doesn't drop it.
  const [state] = useState<AttemptState>(initial.state);
  const autosave = useAutosave(attempt.id, answers, state);

  const latest = useRef(answers);
  useEffect(() => {
    latest.current = answers;
  }, [answers]);

  const submitStarted = useRef(false);
  const submit = useCallback(async () => {
    if (submitStarted.current) return;
    submitStarted.current = true;
    setSubmitting(true);
    setSubmitError(false);
    autosave.stop();
    try {
      const result = await submitWritingAttempt({ attemptId: attempt.id, answers: latest.current });
      if (result && !result.ok) throw new Error(result.error);
    } catch {
      submitStarted.current = false;
      autosave.resume();
      setSubmitting(false);
      setSubmitError(true);
    }
  }, [attempt.id, autosave]);

  const limitSec = attempt.timed && attempt.durationMin ? attempt.durationMin * 60 : null;
  const clock = useTestClock({
    startedAt: attempt.startedAt,
    serverNow,
    limitSec,
    onTimeUp: () => {
      setTimeUp(true);
      setConfirmOpen(false);
      void submit();
    },
  });

  const essayOf = (task: WritingTask) => {
    const value = answers[`task${task.taskNo}`];
    return typeof value === "string" ? value : "";
  };
  const words = tasks.map((task) => countWords(essayOf(task)));
  const task = tasks[active] ?? tasks[0];
  if (!task) return null;
  const taskWords = words[active] ?? 0;
  const progress = wordProgress(taskWords, task.minWords);
  const reached = taskWords >= task.minWords;
  const answerId = `essay-task${task.taskNo}`;
  const counterId = `${answerId}-count`;

  const warnings = tasks.flatMap((x, i) => {
    const count = words[i] ?? 0;
    const line = format(tw.confirmWords, { n: x.taskNo, words: count });
    if (count === 0) return [line, format(tw.emptyTask, { n: x.taskNo })];
    if (count < x.minWords) return [line, format(tw.belowMin, { n: x.taskNo, min: x.minWords })];
    return [line];
  });

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2">
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h1>
        <SaveIndicator t={t} status={autosave.status} />
        <TestClock t={t} elapsed={clock.elapsed} remaining={clock.remaining} />
        <FullScreenButton t={t} />
        <Button type="button" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </header>

      {(timeUp || submitError) && (
        <p role="alert" className="border-b bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {submitError ? t.submitFailed : t.timeUpExam}
        </p>
      )}

      {tasks.length > 1 && (
        <div role="tablist" aria-label={tw.tasks} className="flex gap-2 border-b px-3 py-2">
          {tasks.map((x, i) => (
            <button
              key={x.taskNo}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={cn(
                "min-h-11 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                i === active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              <span className="font-medium">{format(tw.task, { n: x.taskNo })}</span>{" "}
              <span className="tabular-nums opacity-80">{format(tw.wordCount, { n: words[i] ?? 0, min: x.minWords })}</span>
            </button>
          ))}
        </div>
      )}

      <div role="tablist" aria-label={t.paneSwitch} className="flex border-b md:hidden">
        {(["question", "answer"] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={pane === p}
            onClick={() => setPane(p)}
            className={cn(
              "min-h-11 flex-1 border-b-2 text-sm font-medium",
              pane === p ? "border-primary" : "border-transparent text-muted-foreground",
            )}
          >
            {p === "question" ? tw.questionTab : tw.answerTab}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2 md:divide-x">
        <section
          aria-label={format(tw.task, { n: task.taskNo })}
          className={cn("min-h-0 overflow-y-auto p-4", pane === "question" ? "block" : "hidden md:block")}
        >
          <h2 className="mb-3 text-lg font-semibold">{format(tw.task, { n: task.taskNo })}</h2>
          <p className="whitespace-pre-line leading-relaxed">{task.prompt}</p>
          {task.imageUrl && (
            // Signed storage URLs of unknown size, so next/image can't optimise them.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={task.imageUrl} alt={tw.chartAlt} className="mt-4 h-auto max-w-full rounded-lg border bg-white" />
          )}
        </section>

        <section
          className={cn("flex min-h-0 flex-col gap-2 p-4", pane === "answer" ? "flex" : "hidden md:flex")}
        >
          <label htmlFor={answerId} className="font-medium">
            {format(tw.answerLabel, { n: task.taskNo })}
          </label>
          <Textarea
            key={answerId}
            id={answerId}
            value={essayOf(task)}
            onChange={(e) => {
              const text = e.target.value.slice(0, ESSAY_MAX);
              setAnswers((current) => withAnswer(current, `task${task.taskNo}`, text));
            }}
            aria-describedby={counterId}
            spellCheck={false}
            className="min-h-64 flex-1 resize-none text-base leading-relaxed"
          />
          <div id={counterId} className="flex flex-col gap-1" aria-live="polite">
            <div className="flex items-center justify-between text-sm">
              <span className="tabular-nums" data-testid="word-count">
                {format(tw.wordCount, { n: taskWords, min: task.minWords })}
              </span>
              {reached && (
                <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400">
                  <CheckIcon aria-hidden className="size-4" />
                  {tw.minReached}
                </span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label={format(tw.wordCount, { n: taskWords, min: task.minWords })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className={cn("h-full transition-all", reached ? "bg-green-600" : "bg-primary")}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      <SubmitDialog
        t={t}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={tw.confirmTitle}
        summary={format(tw.confirmTime, { time: formatClock(clock.elapsed) })}
        warnings={warnings}
        submitting={submitting}
        onConfirm={() => void submit()}
      />
    </div>
  );
}
