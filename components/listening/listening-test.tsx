"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { submitListeningAttempt } from "@/app/attempts/actions";
import { ExamPlayer, type ExamAudioProgress } from "@/components/listening/exam-player";
import { PracticePlayer } from "@/components/listening/practice-player";
import { QuestionGroup } from "@/components/reading/question-group";
import { QuestionNavigator, type NavigatorPart } from "@/components/reading/question-navigator";
import { SubmitDialog } from "@/components/test/submit-dialog";
import { FullScreenButton } from "@/components/test/full-screen-button";
import { SaveIndicator, TestClock } from "@/components/test/test-status";
import { readBackup, useAutosave } from "@/components/test/use-autosave";
import { useTestClock } from "@/components/test/use-test-clock";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { AttemptAnswers, AttemptMode, AttemptState } from "@/lib/attempts/types";
import type { PublicListeningTest } from "@/lib/content/public";
import { formatClock } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { REVIEW_SECONDS, readSavedVolume, reviewLimitSeconds, saveVolume } from "@/lib/listening/player";
import { answeredQuestions, inputNumberFor, withAnswer } from "@/lib/reading/answers";

export type ListeningAttemptView = {
  id: string;
  mode: AttemptMode;
  timed: boolean;
  durationMin: number | null;
  startedAt: string;
  answers: AttemptAnswers;
  state: AttemptState;
};

type Props = {
  t: Dictionary["test"];
  lt: Dictionary["listening"];
  test: PublicListeningTest;
  attempt: ListeningAttemptView;
  serverNow: number;
};

type ListeningProgress = NonNullable<AttemptState["listening"]>;

/** The Listening test screen: audio bar on top, the current part's questions below. */
export function ListeningTest({ t, lt, test, attempt, serverNow }: Props) {
  const [initial] = useState(() => readBackup(attempt.id) ?? { answers: attempt.answers, state: attempt.state });
  const [answers, setAnswers] = useState<AttemptAnswers>(initial.answers);
  const [flags, setFlags] = useState<number[]>(initial.state.flags ?? []);
  const [notes, setNotes] = useState(initial.state.notes ?? "");
  const [audio, setAudio] = useState<ListeningProgress>(initial.state.listening ?? { part: 0, position: 0 });
  const [part, setPart] = useState(() => Math.min(audio.part, test.parts.length - 1));
  const [volume, setVolume] = useState(() => readSavedVolume());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [timeUp, setTimeUp] = useState(false);

  const practice = attempt.mode === "practice";
  const exam = attempt.mode === "exam";
  const state = useMemo<AttemptState>(
    () => ({ flags, notes, ...(exam ? { listening: audio } : {}) }),
    [flags, notes, exam, audio],
  );
  const autosave = useAutosave(attempt.id, answers, state);

  const latest = useRef({ answers, state });
  useEffect(() => {
    latest.current = { answers, state };
  }, [answers, state]);

  const allGroups = useMemo(() => test.parts.flatMap((p) => p.groups), [test]);
  const answered = useMemo(() => answeredQuestions(allGroups, answers), [allGroups, answers]);
  const partLabels = useMemo(() => test.parts.map((_, i) => format(t.part, { n: i + 1 })), [test, t.part]);
  const parts: NavigatorPart[] = useMemo(
    () =>
      test.parts.map((p, i) => ({
        label: partLabels[i] ?? "",
        numbers: p.groups.flatMap((g) => g.questions.map((q) => q.number)),
      })),
    [test, partLabels],
  );

  const submitStarted = useRef(false);
  const submit = useCallback(async () => {
    if (submitStarted.current) return;
    submitStarted.current = true;
    setSubmitting(true);
    setSubmitError(false);
    autosave.stop();
    try {
      const result = await submitListeningAttempt({ attemptId: attempt.id, ...latest.current });
      if (result && !result.ok) throw new Error(result.error);
    } catch {
      submitStarted.current = false;
      autosave.resume();
      setSubmitting(false);
      setSubmitError(true);
    }
  }, [attempt.id, autosave]);

  // Practice may use the optional timer. In Exam the limit is the end of the
  // 2-minute final review, set once the last part has played.
  const reviewLimit = exam ? reviewLimitSeconds(audio.reviewEndsAt, attempt.startedAt) : null;
  const limitSec = exam ? reviewLimit : attempt.timed && attempt.durationMin ? attempt.durationMin * 60 : null;
  const clock = useTestClock({
    startedAt: attempt.startedAt,
    serverNow,
    limitSec,
    onTimeUp: () => {
      setTimeUp(true);
      if (exam) {
        setConfirmOpen(false);
        void submit();
      }
    },
  });
  const reviewLeft = reviewLimit === null ? null : Math.max(0, clock.remaining ?? 0);
  const [offset] = useState(() => serverNow - Date.now());

  const onAnswer = useCallback((key: string, value: string | string[]) => {
    setAnswers((current) => withAnswer(current, key, value));
  }, []);

  const onToggleFlag = useCallback((n: number) => {
    setFlags((current) => (current.includes(n) ? current.filter((f) => f !== n) : [...current, n].sort((a, b) => a - b)));
  }, []);

  const onVolumeChange = useCallback((value: number) => {
    setVolume(value);
    saveVolume(value);
  }, []);

  const questionsPane = useRef<HTMLDivElement>(null);
  const selectPart = (index: number) => {
    setPart(index);
    questionsPane.current?.scrollTo({ top: 0 });
  };

  const onExamProgress = useCallback(
    (progress: ExamAudioProgress) => {
      setAudio((current) => ({ ...current, ...progress }));
      // A new part starts at position 0: show its questions. Later updates
      // leave the view alone, so students can check other parts meanwhile.
      if (progress.position === 0 && progress.part < test.parts.length) {
        setPart(progress.part);
        questionsPane.current?.scrollTo({ top: 0 });
      }
    },
    [test.parts.length],
  );

  const onExamFinished = useCallback(() => {
    const endsAt = new Date(Date.now() + offset + REVIEW_SECONDS * 1000).toISOString();
    setAudio((current) => ({ ...current, part: test.parts.length, position: 0, reviewEndsAt: endsAt }));
  }, [offset, test.parts.length]);

  const goTo = (n: number) => {
    const index = parts.findIndex((p) => p.numbers.includes(n));
    if (index >= 0 && index !== part) selectPart(index);
    const target = inputNumberFor(allGroups, n);
    window.setTimeout(() => {
      const input = document.getElementById(`answer-${target}`);
      input?.scrollIntoView({ block: "center" });
      input?.focus({ preventScroll: true });
    }, 0);
  };

  const unanswered = test.totalQuestions - answered.size;
  const warnings = [
    unanswered > 0 ? format(t.unansweredWarning, { n: unanswered }) : null,
    flags.length > 0 ? format(t.flaggedWarning, { n: flags.length }) : null,
    exam && reviewLeft === null ? lt.audioStillPlaying : null,
  ].filter((w): w is string => w !== null);

  const current = test.parts[part];

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2">
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{test.title}</h1>
        <SaveIndicator t={t} status={autosave.status} />
        <TestClock t={t} elapsed={clock.elapsed} remaining={clock.remaining} />
        <FullScreenButton t={t} />
        <Button type="button" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </header>

      <section aria-label={lt.audio} className="border-b bg-muted/30 px-3 py-3">
        <div className="mx-auto w-full max-w-3xl">
          {exam ? (
            <ExamPlayer
              t={lt}
              partLabels={partLabels}
              sources={test.parts.map((p) => p.audioUrl)}
              initial={{ part: audio.part, position: audio.position }}
              volume={volume}
              onVolumeChange={onVolumeChange}
              onProgress={onExamProgress}
              onFinished={onExamFinished}
            />
          ) : (
            current && (
              <PracticePlayer
                key={part}
                t={lt}
                src={current.audioUrl}
                partLabel={partLabels[part] ?? ""}
                volume={volume}
                onVolumeChange={onVolumeChange}
              />
            )
          )}
        </div>
      </section>

      {reviewLeft !== null && reviewLeft > 0 && (
        <p role="status" className="border-b bg-primary/10 px-3 py-2 text-sm font-medium" data-testid="review-banner">
          {format(lt.reviewBanner, { time: formatClock(reviewLeft) })}
        </p>
      )}
      {(timeUp || submitError) && (
        <p role="alert" className="border-b bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {submitError ? t.submitFailed : exam ? t.timeUpExam : t.timeUp}
        </p>
      )}

      <div ref={questionsPane} className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <h2 className="text-lg font-semibold">{partLabels[part]}</h2>
          {practice && (
            <details className="rounded-lg border p-3">
              <summary className="cursor-pointer font-medium">{t.notes}</summary>
              <label htmlFor="attempt-notes" className="mt-2 block text-sm text-muted-foreground">
                {t.notesLabel}
              </label>
              <Textarea
                id="attempt-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value.slice(0, 5000))}
                rows={4}
                className="mt-1"
              />
            </details>
          )}
          {current?.groups.map((group) => (
            <QuestionGroup
              key={group.questions[0]?.number}
              t={t}
              group={group}
              answers={answers}
              flags={flags}
              onAnswer={onAnswer}
              onToggleFlag={onToggleFlag}
            />
          ))}
        </div>
      </div>

      <QuestionNavigator
        t={t}
        parts={parts}
        currentPart={part}
        answered={answered}
        flags={flags}
        onSelectPart={selectPart}
        onGoTo={goTo}
      />

      <SubmitDialog
        t={t}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t.confirmTitle}
        summary={format(t.confirmBody, { answered: answered.size, total: test.totalQuestions })}
        warnings={warnings}
        submitting={submitting}
        onConfirm={() => void submit()}
      />
    </div>
  );
}
