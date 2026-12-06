import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import type { WeakType } from "@/lib/reports/summary";
import { lessonForQuestionType } from "@/lib/study";

/** Weak Reading/Listening question types with links to practise and to the matching lesson. */
export function WeakTypes({ t, weak }: { t: Dictionary; weak: WeakType[] }) {
  const p = t.progress;
  return (
    <section aria-labelledby="weak-heading" className="flex flex-col gap-3">
      <div>
        <h2 id="weak-heading" className="text-lg font-semibold">
          {p.weakTypes}
        </h2>
        <p className="text-sm text-muted-foreground">{p.weakHint}</p>
      </div>
      {weak.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{p.weakEmpty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" data-testid="weak-types">
          {weak.map((w) => {
            const lesson = lessonForQuestionType(w.skill, w.type);
            const percent = Math.round(w.share * 100);
            return (
              <li key={`${w.skill}-${w.type}`} className="flex flex-col gap-2 rounded-2xl border p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{t.questionTypes[w.type] ?? w.type}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{t.skills[w.skill].name}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-red-500" style={{ width: `${percent}%` }} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {format(p.correctOf, { c: w.correct, t: w.total })} ({percent}%)
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/${w.skill}`} className={buttonVariants({ size: "sm" })}>
                    {p.practiseThis}
                  </Link>
                  {lesson && (
                    <Link href={`/study/${lesson.slug}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                      {p.lesson}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
