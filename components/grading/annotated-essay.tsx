"use client";

import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { annotateEssay } from "@/lib/grading/annotate";

type Labels = {
  essayWithErrors: string;
  essayHint: string;
  errorsCount: string;
  noErrors: string;
  correction: string;
  reason: string;
  allErrors: string;
  closeError: string;
  criterionNames: Record<string, string>;
};

type AnnotatedError = { quote: string; correction: string; reason: string; criterion: string };

type Props = {
  essay: string;
  errors: AnnotatedError[];
  labels: Labels;
  taskNo: number;
  /** Prefix for ids and test ids; defaults to "task<taskNo>". */
  idPrefix?: string;
};

/** The essay with the grader's errors highlighted; tapping one shows the correction and reason. */
export function AnnotatedEssay({ essay, errors, labels, taskNo, idPrefix = `task${taskNo}` }: Props) {
  const segments = useMemo(() => annotateEssay(essay, errors.map((e) => e.quote)), [essay, errors]);
  const [active, setActive] = useState<number | null>(null);
  const detailId = useId();
  const current = active === null ? null : errors[active];
  const count = labels.errorsCount.replace("{n}", String(errors.length));

  return (
    <section aria-labelledby={`essay-${idPrefix}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`essay-${idPrefix}`} className="font-semibold">
          {labels.essayWithErrors}
        </h3>
        <p className="text-xs text-muted-foreground">{errors.length ? `${count} · ${labels.essayHint}` : labels.noErrors}</p>
      </div>

      <p className="whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 leading-loose" data-testid={`${idPrefix}-annotated`}>
        {segments.map((segment, i) =>
          segment.errorIndex === undefined ? (
            <span key={i}>{segment.text}</span>
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => setActive(active === segment.errorIndex ? null : (segment.errorIndex ?? null))}
              aria-expanded={active === segment.errorIndex}
              aria-controls={detailId}
              className={`rounded-sm px-0.5 underline decoration-wavy decoration-red-600 underline-offset-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
                active === segment.errorIndex ? "bg-red-200 text-red-950 dark:bg-red-900 dark:text-red-50" : "bg-red-50 hover:bg-red-100 dark:bg-red-950/50"
              }`}
            >
              {segment.text}
            </button>
          ),
        )}
      </p>

      <div id={detailId} aria-live="polite" data-testid={`${idPrefix}-error-detail`}>
        {current && (
          <div className="flex flex-col gap-2 rounded-lg border border-red-300 bg-card p-3 shadow-sm dark:border-red-800">
            <p className="text-sm">
              <span className="line-through decoration-red-600">{current.quote}</span>
              <span aria-hidden="true"> → </span>
              <span className="sr-only">{labels.correction}: </span>
              <strong className="text-emerald-700 dark:text-emerald-400">{current.correction}</strong>
            </p>
            <p className="text-sm">
              <span className="font-medium">{labels.reason}: </span>
              {current.reason}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{labels.criterionNames[current.criterion]}</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setActive(null)}>
                {labels.closeError}
              </Button>
            </div>
          </div>
        )}
      </div>

      {errors.length > 0 && (
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer text-sm font-medium">
            {labels.allErrors} ({errors.length})
          </summary>
          <ol className="mt-3 flex flex-col gap-3">
            {errors.map((e, i) => (
              <li key={i} className="flex flex-col gap-1 border-l-2 border-red-400 pl-3 text-sm">
                <p>
                  <span className="line-through decoration-red-600">{e.quote}</span>
                  <span aria-hidden="true"> → </span>
                  <span className="sr-only">{labels.correction}: </span>
                  <strong className="text-emerald-700 dark:text-emerald-400">{e.correction}</strong>
                </p>
                <p className="text-muted-foreground">{e.reason}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
