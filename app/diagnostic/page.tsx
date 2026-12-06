import { Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SectionList } from "@/components/diagnostic/section-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { getLatestDiagnostic } from "@/lib/db/diagnostic";
import { allSubmitted, isSubmitted, nextSection, sectionStatuses } from "@/lib/diagnostic/estimate";
import { loadDiagnosticSections } from "@/lib/diagnostic/load";
import { DIAGNOSTIC_SECTIONS } from "@/lib/diagnostic/types";
import { format } from "@/lib/i18n";
import { SKILLS } from "@/lib/skills";
import { finishDiagnostic, startDiagnostic } from "./actions";

export const metadata: Metadata = { title: "Diagnostic test" };

export default function DiagnosticPage({ searchParams }: PageProps<"/diagnostic">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Diagnostic searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Diagnostic({ searchParams }: Pick<PageProps<"/diagnostic">, "searchParams">) {
  const { user, t } = await requireUser();
  const d = t.diagnostic;
  const { error } = await searchParams;
  const latest = await getLatestDiagnostic(user);

  const header = (
    <header className="flex flex-col gap-3 rounded-3xl border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6">
      <Link href="/dashboard" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
        {t.common.backToDashboard}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <Compass aria-hidden="true" className="size-6 text-primary" />
        {d.title}
      </h1>
      <p className="text-muted-foreground">{d.intro}</p>
    </header>
  );
  const problem = error === "unavailable" && (
    <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
      {d.unavailable}
    </p>
  );

  if (!latest || latest.completedAt) {
    return (
      <>
        {header}
        {problem}
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DIAGNOSTIC_SECTIONS.map((section) => (
            <li key={section} className="rounded-xl border p-3">
              <p className="font-medium">{d.sections[section].name}</p>
              <p className="text-sm text-muted-foreground">{d.sections[section].detail}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <form action={startDiagnostic}>
            <Button type="submit" size="lg">
              {latest ? d.retake : d.start}
            </Button>
          </form>
          {latest && (
            <Link href="/diagnostic/result" className={buttonVariants({ variant: "outline", size: "lg" })}>
              {d.lastResult}
            </Link>
          )}
        </div>
      </>
    );
  }

  const { attempts, estimates } = await loadDiagnosticSections(user, latest);
  const statuses = sectionStatuses(latest, estimates);
  const done = Object.values(statuses).filter(isSubmitted).length;
  const resultIds = Object.fromEntries(
    SKILLS.flatMap((skill) => (attempts[skill]?.submittedAt ? [[skill, attempts[skill].id]] : [])),
  );
  const ready = allSubmitted(statuses);

  return (
    <>
      {header}
      {problem}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium" id="diagnostic-progress">
          {format(d.progress, { done, total: DIAGNOSTIC_SECTIONS.length })}
        </p>
        <div
          role="progressbar"
          aria-labelledby="diagnostic-progress"
          aria-valuemin={0}
          aria-valuemax={DIAGNOSTIC_SECTIONS.length}
          aria-valuenow={done}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / DIAGNOSTIC_SECTIONS.length) * 100}%` }} />
        </div>
      </div>
      <SectionList t={d} speakingT={t.speaking} diagnosticId={latest.id} statuses={statuses} resultIds={resultIds} next={nextSection(statuses)} />
      {ready && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary bg-primary/5 p-4">
          {(statuses.writing === "grading" || statuses.speaking === "grading") && (
            <p className="text-sm text-muted-foreground">{d.gradingNote}</p>
          )}
          <form action={finishDiagnostic}>
            <input type="hidden" name="diagnosticId" value={latest.id} />
            <Button type="submit" size="lg">
              {d.seeResults}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
