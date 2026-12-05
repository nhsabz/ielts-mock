import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ResultsList } from "@/components/progress/results-list";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { loadReportRows } from "@/lib/db/reports";
import { bestBand, filterAttempts, parseReportFilters, testsThisWeek } from "@/lib/reports/summary";
import { SKILLS } from "@/lib/skills";

export const metadata: Metadata = { title: "My reports" };

export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Reports({ searchParams }: Pick<PageProps<"/reports">, "searchParams">) {
  const { user, profile, t } = await requireUser();
  const r = t.reports;
  const filters = parseReportFilters(await searchParams);
  const [rows, now] = await Promise.all([loadReportRows(user, t), serverNow()]);
  const shown = new Set(filterAttempts(rows, filters, now).map((a) => a.id));
  const visible = rows.filter((row) => shown.has(row.id));
  const best = bestBand(visible);

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground underline underline-offset-4">
          {t.common.backToDashboard}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{r.title}</h1>
        <p className="text-muted-foreground">{r.intro}</p>
      </header>

      <dl className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1 rounded-2xl border bg-primary/5 p-3">
          <dt className="text-xs text-muted-foreground">{r.bestBand}</dt>
          <dd className="text-2xl font-bold tabular-nums" data-testid="best-band">
            {best === null ? "–" : best.toFixed(1)}
          </dd>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border p-3">
          <dt className="text-xs text-muted-foreground">{r.testsThisWeek}</dt>
          <dd className="text-2xl font-bold tabular-nums" data-testid="tests-this-week">
            {testsThisWeek(rows, now)}
          </dd>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border p-3">
          <dt className="text-xs text-muted-foreground">{r.results}</dt>
          <dd className="text-2xl font-bold tabular-nums">{visible.length}</dd>
        </div>
      </dl>

      <form method="get" aria-label={r.filters} className="flex flex-wrap items-end gap-3 rounded-2xl border p-3">
        <div className="flex min-w-36 flex-1 flex-col gap-1.5">
          <Label htmlFor="filter-skill">{r.skill}</Label>
          <NativeSelect id="filter-skill" name="skill" defaultValue={filters.skill}>
            <NativeSelectOption value="all">{r.allSkills}</NativeSelectOption>
            {SKILLS.map((skill) => (
              <NativeSelectOption key={skill} value={skill}>
                {t.skills[skill].name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex min-w-36 flex-1 flex-col gap-1.5">
          <Label htmlFor="filter-period">{r.period}</Label>
          <NativeSelect id="filter-period" name="period" defaultValue={filters.period}>
            <NativeSelectOption value="all">{r.allTime}</NativeSelectOption>
            <NativeSelectOption value="7">{r.last7}</NativeSelectOption>
            <NativeSelectOption value="30">{r.last30}</NativeSelectOption>
            <NativeSelectOption value="90">{r.last90}</NativeSelectOption>
          </NativeSelect>
        </div>
        <button type="submit" className={buttonVariants()}>
          {r.apply}
        </button>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{r.empty}</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{r.noMatch}</p>
      ) : (
        <ResultsList t={t} rows={visible} language={profile.language} />
      )}
    </>
  );
}
