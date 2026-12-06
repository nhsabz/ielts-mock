import { CheckCircle2, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createStudyPlan } from "@/app/plan/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { getDiagnosticSet, getLatestDiagnostic } from "@/lib/db/diagnostic";
import { getPlans } from "@/lib/db/study-plan";
import { overallRange, weakAreas, type BandRange, type WeakArea } from "@/lib/diagnostic/estimate";
import { loadDiagnosticSections } from "@/lib/diagnostic/load";
import { format, type Dictionary } from "@/lib/i18n";
import { SKILLS } from "@/lib/skills";

export const metadata: Metadata = { title: "Diagnostic result" };

export default function DiagnosticResultPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Result />
      </Suspense>
    </main>
  );
}

function rangeText(range: BandRange): string {
  return range.low === range.high ? range.mid.toFixed(1) : `${range.low.toFixed(1)}–${range.high.toFixed(1)}`;
}

function weakText(area: WeakArea, t: Dictionary, targetBand: number): string {
  const d = t.diagnostic;
  if (area.kind === "skill") {
    return format(d.weakSkill, {
      skill: t.skills[area.skill].name,
      band: area.band.toFixed(1),
      gap: area.gap.toFixed(1),
      target: targetBand.toFixed(1),
    });
  }
  if (area.kind === "grammar") return format(d.weakGrammar, { area: d.areas[area.area], correct: area.correct, total: area.total });
  return format(d.weakType, {
    skill: t.skills[area.skill].name,
    type: t.questionTypes[area.type],
    correct: area.correct,
    total: area.total,
  });
}

async function Result() {
  const { user, profile, t } = await requireUser();
  const d = t.diagnostic;
  const diagnostic = await getLatestDiagnostic(user);
  if (!diagnostic?.completedAt) redirect("/diagnostic");

  const [{ attempts, estimates }, set, plans] = await Promise.all([
    loadDiagnosticSections(user, diagnostic),
    getDiagnosticSet(diagnostic.setId),
    getPlans(user),
  ]);
  const overall = overallRange(estimates);
  const weak = weakAreas({ estimates, grammar: diagnostic.grammar?.result ?? null, attempts, targetBand: profile.targetBand });
  const hasPlan = plans.latest?.diagnosticId === diagnostic.id;

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/dashboard" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t.common.backToDashboard}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{d.resultTitle}</h1>
        <p className="text-muted-foreground">{d.resultIntro}</p>
      </header>

      <section aria-labelledby="bands-heading" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <h2 id="bands-heading" className="sr-only">
          {d.overall}
        </h2>
        <div className="col-span-2 flex flex-col gap-1 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 p-4 sm:col-span-1">
          <p className="text-sm text-muted-foreground">{d.overall}</p>
          <p className="text-2xl font-bold tabular-nums" data-testid="diagnostic-overall">
            {overall ? rangeText(overall) : "–"}
          </p>
        </div>
        {SKILLS.map((skill) => {
          const estimate = estimates[skill];
          const attempt = attempts[skill];
          return (
            <div key={skill} className="flex flex-col gap-1 rounded-2xl border p-4" data-testid={`diagnostic-band-${skill}`}>
              <p className="text-sm text-muted-foreground">{t.skills[skill].name}</p>
              <p className="text-xl font-semibold tabular-nums">
                {estimate.range
                  ? rangeText(estimate.range)
                  : estimate.status === "grading" || estimate.status === "ungraded"
                    ? d.status[estimate.status]
                    : d.notTaken}
              </p>
              {attempt?.submittedAt && (
                <Link href={`/results/${attempt.id}`} className="text-xs font-medium text-primary underline underline-offset-4">
                  {d.viewSection}
                  <span className="sr-only">: {t.skills[skill].name}</span>
                </Link>
              )}
            </div>
          );
        })}
      </section>

      {diagnostic.grammar && (
        <section aria-labelledby="grammar-heading" className="flex flex-col gap-2 rounded-2xl border p-4">
          <h2 id="grammar-heading" className="font-semibold">
            {d.sections.grammar.name}
          </h2>
          <p className="text-xl font-semibold" data-testid="diagnostic-grammar">
            {format(d.grammarScore, { score: diagnostic.grammar.score, total: diagnostic.grammar.total })}
          </p>
          <p className="text-sm text-muted-foreground">
            {Object.entries(diagnostic.grammar.result.byArea)
              .map(([area, s]) => `${d.areas[area as keyof typeof d.areas]}: ${s.correct}/${s.total}`)
              .join(" · ")}
          </p>
        </section>
      )}

      <section aria-labelledby="weak-heading" className="flex flex-col gap-3">
        <h2 id="weak-heading" className="text-lg font-semibold">
          {d.weakTitle}
        </h2>
        {weak.length === 0 ? (
          <p className="text-sm text-muted-foreground">{d.noWeak}</p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="weak-areas">
            {weak.map((area) => {
              const text = weakText(area, t, profile.targetBand);
              return (
                <li key={text} className="rounded-xl border-l-4 border-amber-500 bg-amber-500/10 p-3 text-sm">
                  {text}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-primary bg-primary/5 p-4">
        {hasPlan ? (
          <Link href="/plan" className={buttonVariants({ size: "lg" })}>
            {d.seePlan}
          </Link>
        ) : (
          <form action={createStudyPlan}>
            <Button type="submit" size="lg">
              {d.makePlan}
            </Button>
          </form>
        )}
        <Link href="/diagnostic" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          {d.retake}
        </Link>
      </div>

      {diagnostic.grammar && set && (
        <section aria-labelledby="review-heading" className="flex flex-col gap-3">
          <h2 id="review-heading" className="text-lg font-semibold">
            {d.reviewTitle}
          </h2>
          <ol className="flex flex-col gap-2">
            {set.grammar.map((q) => {
              const answer = diagnostic.grammar?.answers[String(q.number)];
              const correct = answer === q.answer;
              const optionText = (key: string | undefined) => {
                const option = q.options.find((o) => o.key === key);
                return option ? `${option.key}. ${option.text}` : d.noAnswer;
              };
              return (
                <li key={q.number} className="flex gap-3 rounded-xl border p-3 text-sm">
                  {correct ? (
                    <CheckCircle2 aria-label={d.correct} className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle aria-label={d.incorrect} className="mt-0.5 size-5 shrink-0 text-destructive" />
                  )}
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">
                      {q.number}. {q.text}
                    </p>
                    <p>{format(d.yourAnswer, { answer: optionText(answer) })}</p>
                    {!correct && <p>{format(d.correctAnswer, { answer: optionText(q.answer) })}</p>}
                    <p className="text-muted-foreground">{q.explanation}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </>
  );
}
