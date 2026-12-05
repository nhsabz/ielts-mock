import Link from "next/link";
import { GradeReport } from "@/components/grading/grade-report";
import { GradingRefresher } from "@/components/grading/grading-refresher";
import { RetryGradingButton } from "@/components/grading/retry-grading-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Attempt } from "@/lib/attempts/types";
import { minutesAndSeconds } from "@/lib/dates/format-duration";
import type { SubmissionGrading } from "@/lib/db/grading";
import type { WritingSubmission } from "@/lib/db/writing";
import { writingBand } from "@/lib/grading/bands";
import { MIN_GRADABLE_WORDS } from "@/lib/grading/config";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

type Submission = WritingSubmission & { imageUrl?: string };

type Props = {
  t: Dictionary;
  attempt: Attempt;
  title: string;
  submissions: Submission[];
  grading: Map<string, SubmissionGrading>;
  dailyLimit: number;
  modelAnswers: Partial<Record<1 | 2, string>>;
};

type TaskState = "graded" | "queued" | "running" | "failed" | "tooShort" | "limit";

function stateOf(s: Submission, grading: SubmissionGrading | undefined): TaskState {
  if (grading?.result) return "graded";
  if (grading?.job?.status === "running") return "running";
  if (grading?.job?.status === "queued") return "queued";
  if (grading?.job?.status === "failed") return "failed";
  if (s.wordCount < MIN_GRADABLE_WORDS) return "tooShort";
  return "limit";
}

/** Submitted essays with their AI grades, or the grading status while they wait. */
export function WritingResult({ t, attempt, title, submissions, grading, dailyLimit, modelAnswers }: Props) {
  const r = t.results;
  const g = t.grading;
  const time = minutesAndSeconds(attempt.timeSpentSec ?? 0);
  const modeLabel = attempt.mode === "custom" ? r.custom : attempt.timed ? t.writing.timedTitle : t.writing.untimedTitle;

  const states = submissions.map((s) => stateOf(s, grading.get(s.id)));
  const inProgress = states.some((s) => s === "queued" || s === "running");
  const canRetry = states.some((s) => s === "failed" || s === "limit");
  const taskBands = submissions.map((s, i) =>
    states[i] === "tooShort" ? 0 : (grading.get(s.id)?.result?.band ?? null),
  );
  const allBanded = taskBands.every((b) => b !== null);
  const band =
    attempt.band ??
    (allBanded
      ? writingBand(
          taskBands[submissions.findIndex((s) => s.taskNo === 1)] ?? null,
          taskBands[submissions.findIndex((s) => s.taskNo === 2)] ?? null,
        )
      : null);

  const statusLabel: Record<TaskState, string> = {
    graded: g.statusGraded,
    queued: g.statusQueued,
    running: g.statusRunning,
    failed: g.statusFailed,
    tooShort: g.statusTooShort,
    limit: g.statusLimit,
  };

  return (
    <>
      <GradingRefresher active={inProgress} />
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">{t.skills.writing.name}</p>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </header>

      {band !== null ? (
        <section
          aria-labelledby="writing-band"
          className="flex items-center gap-4 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent p-5"
        >
          <div className="flex size-20 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
            <span className="text-3xl font-bold" data-testid="writing-band">
              {band.toFixed(1)}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 id="writing-band" className="text-lg font-semibold">
              {g.writingBand}
            </h2>
            {submissions.length > 1 && <p className="text-sm text-muted-foreground">{g.writingBandHint}</p>}
            <p className="text-xs text-muted-foreground">{t.common.estimateNote}</p>
          </div>
        </section>
      ) : (
        <section role="status" className="flex flex-col gap-1 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <p className="font-semibold">{r.writingSubmitted}</p>
          <p className="text-sm">{inProgress ? g.queuedHint : r.writingPending}</p>
        </section>
      )}

      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 rounded-xl border p-3">
          <dt className="text-xs text-muted-foreground">{r.time}</dt>
          <dd className="text-xl font-semibold">{format(r.minutesSeconds, time)}</dd>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border p-3">
          <dt className="text-xs text-muted-foreground">{r.mode}</dt>
          <dd className="text-xl font-semibold">{modeLabel}</dd>
        </div>
      </dl>

      {submissions.map((s, i) => {
        const state = states[i] ?? "limit";
        const result = grading.get(s.id)?.result;
        return (
          <section key={s.id} aria-labelledby={`task-${s.taskNo}`} className="flex flex-col gap-4 rounded-2xl border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`task-${s.taskNo}`} className="text-lg font-semibold">
                {format(r.task, { n: s.taskNo })}
              </h2>
              <Badge variant="secondary" data-testid={`task${s.taskNo}-words`}>
                {format(r.words, { n: s.wordCount })}
              </Badge>
              {s.wordCount < s.minWords && <Badge variant="destructive">{format(r.belowMinimum, { n: s.minWords })}</Badge>}
              <Badge
                variant={state === "failed" ? "destructive" : state === "graded" ? "default" : "outline"}
                className="ml-auto"
                data-testid={`task${s.taskNo}-status`}
              >
                {statusLabel[state]}
              </Badge>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-medium">{t.writing.promptLabel}</summary>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{s.prompt}</p>
              {s.imageUrl && (
                // Signed storage URLs of unknown size, so next/image can't optimise them.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.imageUrl} alt={t.writing.chartAlt} className="mt-2 h-auto max-w-full rounded-lg border bg-white" />
              )}
            </details>

            {result ? (
              <GradeReport t={t} taskNo={s.taskNo} essay={s.essay} result={result} />
            ) : (
              <>
                {state !== "graded" && (
                  <p className="text-sm text-muted-foreground">
                    {state === "failed"
                      ? g.failedHint
                      : state === "tooShort"
                        ? format(g.tooShortHint, { n: MIN_GRADABLE_WORDS })
                        : state === "limit"
                          ? format(g.limitHint, { n: dailyLimit })
                          : g.queuedHint}
                  </p>
                )}
                <p className="whitespace-pre-wrap leading-relaxed">{s.essay || <span className="text-muted-foreground">{r.noAnswer}</span>}</p>
              </>
            )}

            {modelAnswers[s.taskNo] && (
              <details className="rounded-xl border border-emerald-300/70 bg-emerald-50/50 p-3 dark:border-emerald-800 dark:bg-emerald-950/20">
                <summary className="cursor-pointer font-medium">{g.modelAnswer}</summary>
                <p className="mt-2 text-xs text-muted-foreground">{g.modelAnswerHint}</p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed" data-testid={`task${s.taskNo}-model-answer`}>
                  {modelAnswers[s.taskNo]}
                </p>
              </details>
            )}
          </section>
        );
      })}

      {canRetry && (
        <RetryGradingButton attemptId={attempt.id} labels={{ retry: g.retry, retrying: g.retrying, retryFailed: g.retryFailed }} />
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/writing" className={buttonVariants()}>
          {r.tryAnother}
        </Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          {t.common.backToDashboard}
        </Link>
      </div>
    </>
  );
}
