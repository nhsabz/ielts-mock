import { Badge } from "@/components/ui/badge";
import type { GradingResultView } from "@/lib/db/grading";
import { CRITERIA, type Criterion } from "@/lib/grading/schema";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { AnnotatedEssay } from "./annotated-essay";

type Props = {
  t: Dictionary;
  taskNo: 1 | 2;
  essay: string;
  result: GradingResultView;
  /** Replaces the "Graded by" line, e.g. on the example report, which no model graded. */
  footnote?: string;
};

export function criterionNames(t: Dictionary, taskNo: 1 | 2): Record<Criterion, string> {
  const g = t.grading;
  return {
    taskResponse: taskNo === 1 ? g.taskAchievement : g.taskResponse,
    coherenceCohesion: g.coherenceCohesion,
    lexicalResource: g.lexicalResource,
    grammaticalRange: g.grammaticalRange,
  };
}

/** One graded task: band per criterion with quoted evidence, the annotated essay and the top 3 fixes. */
export function GradeReport({ t, taskNo, essay, result, footnote }: Props) {
  const g = t.grading;
  const names = criterionNames(t, taskNo);
  const { grade } = result;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 p-4">
        <div
          className="flex size-16 shrink-0 flex-col items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
          data-testid={`task${taskNo}-band`}
        >
          <span className="text-2xl font-bold leading-none">{result.band.toFixed(1)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-muted-foreground">{format(g.taskBand, { n: taskNo })}</p>
          <p className="text-sm leading-relaxed">{grade.summary}</p>
        </div>
      </div>

      <section aria-labelledby={`criteria-${taskNo}`} className="flex flex-col gap-3">
        <h3 id={`criteria-${taskNo}`} className="font-semibold">
          {g.criteria}
        </h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {CRITERIA.map((c) => {
            const item = grade.criteria[c];
            return (
              <li key={c} className="flex flex-col gap-2 rounded-xl border p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{names[c]}</p>
                  <Badge className="shrink-0 text-sm tabular-nums">{item.band.toFixed(1)}</Badge>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(item.band / 9) * 100}%` }} />
                </div>
                <p className="text-sm text-muted-foreground">{item.comment}</p>
                <details>
                  <summary className="cursor-pointer text-xs font-medium">{g.evidence}</summary>
                  <ul className="mt-2 flex flex-col gap-1">
                    {item.evidence.map((quote, i) => (
                      <li key={i} className="border-l-2 border-primary/40 pl-2 text-xs italic">
                        “{quote}”
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby={`fixes-${taskNo}`} className="flex flex-col gap-3">
        <h3 id={`fixes-${taskNo}`} className="font-semibold">
          {g.topFixes}
        </h3>
        <ol className="flex flex-col gap-3">
          {grade.topFixes.map((fix, i) => (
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
                <p lang="bn" className="rounded-md bg-muted/60 p-2 text-sm">
                  <span className="sr-only">{g.inBangla}: </span>
                  {fix.explanationBn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <AnnotatedEssay
        essay={essay}
        errors={grade.errors}
        taskNo={taskNo}
        labels={{
          essayWithErrors: g.essayWithErrors,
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

      <p className="text-xs text-muted-foreground">
        {footnote ??
          format(g.gradedBy, { provider: result.provider.replace("(own key)", `(${g.ownKey})`), model: result.model })}{" "}
        {t.common.estimateNote}
      </p>
    </div>
  );
}
