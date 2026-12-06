import Link from "next/link";
import { AnnotatedEssay } from "@/components/grading/annotated-essay";
import { GradingRefresher } from "@/components/grading/grading-refresher";
import { RetryGradingButton } from "@/components/grading/retry-grading-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Attempt } from "@/lib/attempts/types";
import { formatClock, minutesAndSeconds } from "@/lib/dates/format-duration";
import type { SpeakingGrading } from "@/lib/db/speaking-grading";
import { MIN_SPEECH_SECONDS } from "@/lib/grading/config";
import { SPEAKING_CRITERIA, type SpeakingCriterion } from "@/lib/grading/speaking-schema";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

export type ResultAnswer = { id: string; partNo: number; question: string; durationSec: number; url?: string };

type Props = {
  t: Dictionary;
  attempt: Attempt;
  title: string;
  answers: ResultAnswer[];
  grading: SpeakingGrading;
  dailyLimit: number;
};

type State = "graded" | "queued" | "running" | "failed" | "tooShort" | "limit";

export function speakingCriterionNames(t: Dictionary): Record<SpeakingCriterion, string> {
  const s = t.speaking;
  return {
    fluencyCoherence: s.fluencyCoherence,
    lexicalResource: t.grading.lexicalResource,
    grammaticalRange: t.grading.grammaticalRange,
    pronunciation: s.pronunciation,
  };
}

/** A Speaking test's AI grade: bands, each answer with playback and its marked transcript, phrasings and fixes. */
export function SpeakingResult({ t, attempt, title, answers, grading, dailyLimit }: Props) {
  const r = t.results;
  const g = t.grading;
  const s = t.speaking;
  const names = speakingCriterionNames(t);
  const result = grading.result;
  const totalSeconds = answers.reduce((sum, a) => sum + a.durationSec, 0);
  const state: State = result
    ? "graded"
    : grading.job?.status === "running"
      ? "running"
      : grading.job?.status === "queued"
        ? "queued"
        : grading.job?.status === "failed"
          ? "failed"
          : totalSeconds < MIN_SPEECH_SECONDS
            ? "tooShort"
            : "limit";
  const inProgress = state === "queued" || state === "running";
  const transcripts = new Map(result?.grade.transcripts.map((tr) => [tr.id, tr.text]) ?? []);
  const time = minutesAndSeconds(attempt.timeSpentSec ?? 0);
  const statusText: Record<State, string> = {
    graded: "",
    queued: s.queuedHint,
    running: s.queuedHint,
    failed: g.failedHint,
    tooShort: format(s.tooShortHint, { n: MIN_SPEECH_SECONDS }),
    limit: format(s.limitHint, { n: dailyLimit }),
  };

  return (
    <>
      <GradingRefresher active={inProgress} />
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">{t.skills.speaking.name}</p>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </header>

      {result ? (
        <section
          aria-labelledby="speaking-band"
          className="flex items-center gap-4 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent p-5"
        >
          <div className="flex size-20 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
            <span className="text-3xl font-bold" data-testid="speaking-band">
              {result.band.toFixed(1)}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 id="speaking-band" className="text-lg font-semibold">
              {s.speakingBand}
            </h2>
            <p className="text-sm leading-relaxed">{result.grade.summary}</p>
            {result.bands.pronunciation === null && <p className="text-xs text-muted-foreground">{s.noPronunciationNote}</p>}
          </div>
        </section>
      ) : (
        <section role="status" className="flex flex-col gap-1 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <p className="font-semibold" data-testid="speaking-status">
            {state === "failed" ? g.statusFailed : state === "tooShort" ? g.statusTooShort : state === "limit" ? g.statusLimit : s.submitted}
          </p>
          <p className="text-sm">{statusText[state]}</p>
        </section>
      )}

      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 rounded-xl border p-3">
          <dt className="text-xs text-muted-foreground">{r.time}</dt>
          <dd className="text-xl font-semibold">{format(r.minutesSeconds, time)}</dd>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border p-3">
          <dt className="text-xs text-muted-foreground">{s.speakingTime}</dt>
          <dd className="text-xl font-semibold">{formatClock(totalSeconds)}</dd>
        </div>
      </dl>

      {(state === "failed" || state === "limit") && (
        <RetryGradingButton
          attemptId={attempt.id}
          skill="speaking"
          labels={{ retry: g.retry, retrying: g.retrying, retryFailed: g.retryFailed }}
        />
      )}

      {result && (
        <>
          <section aria-labelledby="speaking-criteria" className="flex flex-col gap-3">
            <h2 id="speaking-criteria" className="text-lg font-semibold">
              {g.criteria}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {SPEAKING_CRITERIA.map((c) => {
                const item = result.grade.criteria[c];
                return (
                  <li key={c} className="flex flex-col gap-2 rounded-xl border p-3" data-testid={`criterion-${c}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{names[c]}</p>
                      <Badge variant={item ? "default" : "outline"} className="shrink-0 text-sm tabular-nums">
                        {item ? item.band.toFixed(1) : s.notAssessed}
                      </Badge>
                    </div>
                    {item ? (
                      <>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(item.band / 9) * 100}%` }} />
                        </div>
                        <p className="text-sm text-muted-foreground">{item.comment}</p>
                        <details>
                          <summary className="cursor-pointer text-xs font-medium">{s.evidence}</summary>
                          <ul className="mt-2 flex flex-col gap-1">
                            {item.evidence.map((quote, i) => (
                              <li key={i} className="border-l-2 border-primary/40 pl-2 text-xs italic">
                                “{quote}”
                              </li>
                            ))}
                          </ul>
                        </details>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">{s.notAssessedHint}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="speaking-fixes" className="flex flex-col gap-3">
            <h2 id="speaking-fixes" className="text-lg font-semibold">
              {g.topFixes}
            </h2>
            <ol className="flex flex-col gap-3">
              {result.grade.topFixes.map((fix, i) => (
                <li key={i} className="flex gap-3 rounded-xl border p-3">
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-900 dark:bg-amber-900 dark:text-amber-50"
                  >
                    {i + 1}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="font-medium">{fix.title}</p>
                    <p className="text-sm">{fix.explanation}</p>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">{s.showBangla}</summary>
                      <p lang="bn" className="mt-1 rounded-md bg-muted/60 p-2 text-sm">
                        {fix.explanationBn}
                      </p>
                    </details>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {result.grade.betterPhrasings.length > 0 && (
            <section aria-labelledby="speaking-phrasings" className="flex flex-col gap-3">
              <h2 id="speaking-phrasings" className="text-lg font-semibold">
                {s.betterPhrasings}
              </h2>
              <ul className="flex flex-col gap-2">
                {result.grade.betterPhrasings.map((p, i) => (
                  <li key={i} className="flex flex-col gap-1 rounded-xl border p-3 text-sm">
                    <p>
                      <span className="text-muted-foreground">“{p.original}”</span>
                      <span aria-hidden="true"> → </span>
                      <span className="sr-only">{s.betterWay}: </span>
                      <strong className="text-emerald-700 dark:text-emerald-400">“{p.better}”</strong>
                    </p>
                    <p className="text-muted-foreground">{p.why}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section aria-labelledby="speaking-answers" className="flex flex-col gap-4">
        <h2 id="speaking-answers" className="text-lg font-semibold">
          {s.yourAnswers}
        </h2>
        {answers.length === 0 && <p className="text-muted-foreground">{s.noAnswers}</p>}
        {answers.map((a) => {
          const transcript = transcripts.get(a.id);
          return (
            <article key={a.id} className="flex flex-col gap-3 rounded-2xl border p-4" data-testid={`answer-${a.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{format(s.part, { n: a.partNo })}</Badge>
                <span className="text-xs tabular-nums text-muted-foreground">{formatClock(a.durationSec)}</span>
              </div>
              <p className="whitespace-pre-line font-medium">{a.question}</p>
              {a.url && <audio controls preload="none" src={a.url} className="w-full" aria-label={s.playAnswer} />}
              {transcript !== undefined && result && (
                <AnnotatedEssay
                  essay={transcript || "…"}
                  errors={result.grade.errors.filter((e) => e.answerId === a.id)}
                  taskNo={0}
                  idPrefix={`answer-${a.id}`}
                  labels={{
                    essayWithErrors: s.transcript,
                    essayHint: g.essayHint,
                    errorsCount: g.errorsCount,
                    noErrors: g.noErrors,
                    correction: g.correction,
                    reason: g.reason,
                    allErrors: g.allErrors,
                    closeError: g.closeError,
                    criterionNames: names,
                  }}
                />
              )}
            </article>
          );
        })}
      </section>

      {result && (
        <p className="text-xs text-muted-foreground">
          {format(g.gradedBy, { provider: result.provider.replace("(own key)", `(${g.ownKey})`), model: result.model })}{" "}
          {t.common.estimateNote}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/speaking" className={buttonVariants()}>
          {r.tryAnother}
        </Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          {t.common.backToDashboard}
        </Link>
      </div>
    </>
  );
}
