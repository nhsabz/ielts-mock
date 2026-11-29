import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Attempt } from "@/lib/attempts/types";
import { minutesAndSeconds } from "@/lib/dates/format-duration";
import type { WritingSubmission } from "@/lib/db/writing";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

type Props = {
  t: Dictionary;
  attempt: Attempt;
  title: string;
  submissions: (WritingSubmission & { imageUrl?: string })[];
};

/** Submitted essays. Grading is added later, so every task shows "waiting for grading". */
export function WritingResult({ t, attempt, title, submissions }: Props) {
  const r = t.results;
  const time = minutesAndSeconds(attempt.timeSpentSec ?? 0);
  const modeLabel = attempt.mode === "custom" ? r.custom : attempt.timed ? t.writing.timedTitle : t.writing.untimedTitle;

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">{t.skills.writing.name}</p>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </header>

      <section role="status" className="flex flex-col gap-1 rounded-xl border border-primary/40 bg-primary/5 p-4">
        <p className="font-semibold">{r.writingSubmitted}</p>
        <p className="text-sm">{r.writingPending}</p>
      </section>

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

      {submissions.map((s) => (
        <section key={s.id} aria-labelledby={`task-${s.taskNo}`} className="flex flex-col gap-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={`task-${s.taskNo}`} className="text-lg font-semibold">
              {format(r.task, { n: s.taskNo })}
            </h2>
            <Badge variant="secondary" data-testid={`task${s.taskNo}-words`}>
              {format(r.words, { n: s.wordCount })}
            </Badge>
            {s.wordCount < s.minWords && <Badge variant="destructive">{format(r.belowMinimum, { n: s.minWords })}</Badge>}
            <Badge variant="outline" className="ml-auto">
              {r.status}: {r.pending}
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
          <p className="whitespace-pre-wrap leading-relaxed">{s.essay || <span className="text-muted-foreground">{r.noAnswer}</span>}</p>
        </section>
      ))}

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
