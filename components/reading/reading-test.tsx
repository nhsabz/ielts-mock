"use client";

import { AArrowDownIcon, AArrowUpIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "cn";
import { submitReadingAttempt } from "@/app/attempts/actions";
import { PassageView } from "@/components/reading/passage-view";
import { QuestionGroup } from "@/components/reading/question-group";
import { QuestionNavigator, type NavigatorPart } from "@/components/reading/question-navigator";
import { SubmitDialog } from "@/components/test/submit-dialog";
import { FullScreenButton } from "@/components/test/full-screen-button";
import { SaveIndicator, TestClock } from "@/components/test/test-status";
import { readBackup, useAutosave } from "@/components/test/use-autosave";
import { useTestClock } from "@/components/test/use-test-clock";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AttemptAnswers, AttemptMode, AttemptState } from "@/lib/attempts/types";
import type { PublicReadingTest } from "@/lib/content/public";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { answeredQuestions, inputNumberFor, withAnswer } from "@/lib/reading/answers";
import { mergeRanges, type Range } from "@/lib/reading/highlights";

export type ReadingAttemptView = {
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
  vocabT: Dictionary["vocab"];
  test: PublicReadingTest;
  attempt: ReadingAttemptView;
  serverNow: number;
};

const TEXT_SIZES = ["text-sm", "text-base", "text-lg", "text-xl"] as const;

/** The computer-delivered style Reading test screen. */
export function ReadingTest({ t, vocabT, test, attempt, serverNow }: Props) {
  const [initial] = useState(() => readBackup(attempt.id) ?? { answers: attempt.answers, state: attempt.state });
  const [answers, setAnswers] = useState<AttemptAnswers>(initial.answers);
  const [flags, setFlags] = useState<number[]>(initial.state.flags ?? []);
  const [highlights, setHighlights] = useState<Record<string, Range[]>>(initial.state.highlights ?? {});
  const [notes, setNotes] = useState(initial.state.notes ?? "");
  const [part, setPart] = useState(0);
  const [mobileTab, setMobileTab] = useState<"passage" | "questions">("passage");
  const [textSize, setTextSize] = useState(1);
  const [split, setSplit] = useState(50);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [timeUp, setTimeUp] = useState(false);

  const practice = attempt.mode === "practice";
  const exam = attempt.mode === "exam";
  const state = useMemo<AttemptState>(() => ({ flags, highlights, notes }), [flags, highlights, notes]);
  const autosave = useAutosave(attempt.id, answers, state);

  const latest = useRef({ answers, state });
  useEffect(() => {
    latest.current = { answers, state };
  }, [answers, state]);

  const allGroups = useMemo(() => test.passages.flatMap((p) => p.groups), [test]);
  const answered = useMemo(() => answeredQuestions(allGroups, answers), [allGroups, answers]);
  const parts: NavigatorPart[] = useMemo(
    () =>
      test.passages.map((p, i) => ({
        label: format(t.passage, { n: i + 1 }),
        numbers: p.groups.flatMap((g) => g.questions.map((q) => q.number)),
      })),
    [test, t.passage],
  );

  const submitStarted = useRef(false);
  const submit = useCallback(async () => {
    if (submitStarted.current) return;
    submitStarted.current = true;
    setSubmitting(true);
    setSubmitError(false);
    autosave.stop();
    try {
      const result = await submitReadingAttempt({ attemptId: attempt.id, ...latest.current });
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
      if (exam) {
        setConfirmOpen(false);
        void submit();
      }
    },
  });

  const onAnswer = useCallback((key: string, value: string | string[]) => {
    setAnswers((current) => withAnswer(current, key, value));
  }, []);

  const onToggleFlag = useCallback((n: number) => {
    setFlags((current) => (current.includes(n) ? current.filter((f) => f !== n) : [...current, n].sort((a, b) => a - b)));
  }, []);

  const onHighlight = useCallback((added: { key: string; range: Range }[]) => {
    setHighlights((current) => {
      const next = { ...current };
      for (const { key, range } of added) next[key] = mergeRanges([...(next[key] ?? []), range]);
      return next;
    });
  }, []);

  const onClearHighlights = useCallback(() => {
    setHighlights((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${part}:`))),
    );
  }, [part]);

  const passagePane = useRef<HTMLDivElement>(null);
  const questionsPane = useRef<HTMLDivElement>(null);

  const selectPart = (index: number) => {
    setPart(index);
    passagePane.current?.scrollTo({ top: 0 });
    questionsPane.current?.scrollTo({ top: 0 });
  };

  const goTo = (n: number) => {
    const index = parts.findIndex((p) => p.numbers.includes(n));
    if (index >= 0 && index !== part) selectPart(index);
    setMobileTab("questions");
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
  ].filter((w): w is string => w !== null);

  const passage = test.passages[part];
  const layout = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const resizeTo = (clientX: number) => {
    const box = layout.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    setSplit(clamp(Math.round(((clientX - box.left) / box.width) * 100), 25, 75));
  };

  return (
    <div className={cn("flex h-dvh flex-col", TEXT_SIZES[textSize])}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2">
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{test.title}</h1>
        <div role="group" aria-label={t.textSize} className="flex items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => setTextSize((s) => Math.max(0, s - 1))}
            disabled={textSize === 0}
            aria-label={t.smaller}
          >
            <AArrowDownIcon aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => setTextSize((s) => Math.min(TEXT_SIZES.length - 1, s + 1))}
            disabled={textSize === TEXT_SIZES.length - 1}
            aria-label={t.larger}
          >
            <AArrowUpIcon aria-hidden />
          </Button>
        </div>
        <SaveIndicator t={t} status={autosave.status} />
        <TestClock t={t} elapsed={clock.elapsed} remaining={clock.remaining} />
        <FullScreenButton t={t} />
        <Button type="button" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting ? t.submitting : t.submit}
        </Button>
      </header>

      {(timeUp || submitError) && (
        <p role="alert" className="border-b bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {submitError ? t.submitFailed : exam ? t.timeUpExam : t.timeUp}
        </p>
      )}

      <div role="tablist" aria-label={t.paneSwitch} className="flex border-b md:hidden">
        {(["passage", "questions"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mobileTab === tab}
            onClick={() => setMobileTab(tab)}
            className={cn(
              "min-h-11 flex-1 border-b-2 text-sm font-medium",
              mobileTab === tab ? "border-primary" : "border-transparent text-muted-foreground",
            )}
          >
            {tab === "passage" ? t.passageTab : t.questionsTab}
          </button>
        ))}
      </div>

      <div
        ref={layout}
        className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[var(--split)_0.75rem_1fr]"
        style={{ "--split": `${split}%` } as React.CSSProperties}
      >
        <div
          ref={passagePane}
          className={cn("min-h-0 overflow-y-auto p-4", mobileTab === "passage" ? "block" : "hidden md:block")}
        >
          {passage && (
            <PassageView
              key={part}
              t={t}
              vocabT={vocabT}
              source={test.id}
              passage={passage}
              passageIndex={part}
              highlights={highlights}
              onHighlight={onHighlight}
              onClearHighlights={onClearHighlights}
              practice={practice}
            />
          )}
        </div>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t.resize}
          aria-valuenow={split}
          aria-valuemin={25}
          aria-valuemax={75}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setSplit((s) => clamp(s - 5, 25, 75));
            if (e.key === "ArrowRight") setSplit((s) => clamp(s + 5, 25, 75));
          }}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => dragging.current && resizeTo(e.clientX)}
          onPointerUp={() => {
            dragging.current = false;
          }}
          className="hidden cursor-col-resize items-center justify-center bg-muted hover:bg-muted-foreground/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:flex"
        >
          <span aria-hidden className="h-8 w-1 rounded-full bg-muted-foreground/40" />
        </div>

        <div
          ref={questionsPane}
          className={cn("min-h-0 overflow-y-auto p-4", mobileTab === "questions" ? "block" : "hidden md:block")}
        >
          <div className="flex flex-col gap-6">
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
            {passage?.groups.map((group) => (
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

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
