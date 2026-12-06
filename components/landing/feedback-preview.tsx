import { criterionNames } from "@/components/grading/grade-report";
import { demoResult } from "@/lib/demo/writing-demo";
import { CRITERIA } from "@/lib/grading/schema";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

/** A small, static picture of the Writing report for the landing page, built from the demo data. */
export function FeedbackPreview({ t }: { t: Dictionary }) {
  const names = criterionNames(t, 2);
  const { grade } = demoResult;
  const error = grade.errors.find((e) => e.quote === "children is too small for school") ?? grade.errors[0];

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5" data-testid="feedback-preview">
      <div className="flex items-center gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
          {demoResult.band.toFixed(1)}
        </div>
        <p className="text-sm font-medium text-muted-foreground">{format(t.grading.taskBand, { n: 2 })}</p>
      </div>

      <ul className="flex flex-col gap-2">
        {CRITERIA.map((c) => (
          <li key={c} className="flex flex-col gap-1">
            <div className="flex justify-between gap-2 text-sm">
              <span>{names[c]}</span>
              <span className="font-semibold tabular-nums">{grade.criteria[c].band.toFixed(1)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(grade.criteria[c].band / 9) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      {error && (
        <div className="flex flex-col gap-1 rounded-xl bg-muted/60 p-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">{t.landing.demoErrorLabel}</p>
          <p>
            <span className="rounded bg-amber-200 px-1 text-amber-950 line-through decoration-amber-700 dark:bg-amber-800 dark:text-amber-50">
              {error.quote}
            </span>
          </p>
          <p className="font-medium text-emerald-800 dark:text-emerald-300">→ {error.correction}</p>
          <p className="text-muted-foreground">{error.reason}</p>
        </div>
      )}
    </div>
  );
}
