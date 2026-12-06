import { CalendarCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/plan/auto-refresh";
import { TaskList } from "@/components/plan/task-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { shortDate, shortWeekday } from "@/lib/dates/format-date";
import { getPlans } from "@/lib/db/study-plan";
import { dailyPlanLimit } from "@/lib/grading/config";
import { format } from "@/lib/i18n";
import { loadTaskViews, planRange, taskLabels } from "@/lib/plan/load";
import { tasksByDay } from "@/lib/plan/tasks";
import { homeDate } from "@/lib/reports/summary";
import { createStudyPlan } from "./actions";

export const metadata: Metadata = { title: "Study plan" };

export default function PlanPage({ searchParams }: PageProps<"/plan">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Plan searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Plan({ searchParams }: Pick<PageProps<"/plan">, "searchParams">) {
  const { user, profile, t } = await requireUser();
  const p = t.plan;
  const lang = profile.language;
  const [{ limit }, { latest, ready }, now] = await Promise.all([searchParams, getPlans(user), serverNow()]);
  const today = homeDate(now);
  const writing = latest?.status === "queued" || latest?.status === "running";

  const createButton = (label: string, variant: "default" | "outline" = "default") => (
    <form action={createStudyPlan}>
      <Button type="submit" variant={variant}>
        {label}
      </Button>
    </form>
  );

  const days = ready ? tasksByDay(await loadTaskViews(user, ready, planRange(ready).from, planRange(ready).to)) : [];

  return (
    <>
      <header className="flex flex-col gap-3 rounded-3xl border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6">
        <Link href="/dashboard" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t.common.backToDashboard}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <CalendarCheck aria-hidden="true" className="size-6 text-primary" />
          {p.title}
        </h1>
        <p className="text-muted-foreground">{p.intro}</p>
      </header>

      {limit && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {format(p.limitReached, { n: dailyPlanLimit() })}
        </p>
      )}

      {writing && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary bg-primary/5 p-4">
          <span className="size-3 animate-pulse rounded-full bg-primary" aria-hidden="true" />
          <p className="flex-1 text-sm">{p.queued}</p>
          <Link href="/plan" className={buttonVariants({ variant: "outline", size: "sm" })}>
            {p.refresh}
          </Link>
          <AutoRefresh />
        </div>
      )}

      {latest?.status === "failed" && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
          <p className="flex-1 text-sm">{p.failed}</p>
          {createButton(p.retry, "outline")}
        </div>
      )}

      {!latest && (
        <section className="flex flex-col gap-3 rounded-2xl border border-dashed p-6">
          <p className="font-medium">{p.empty}</p>
          <p className="text-sm text-muted-foreground">{p.emptyHint}</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/diagnostic" className={buttonVariants()}>
              {t.diagnostic.dashboardCta}
            </Link>
            {createButton(p.create, "outline")}
          </div>
        </section>
      )}

      {ready?.plan && (
        <>
          <section aria-labelledby="overview-heading" className="flex flex-col gap-2">
            <h2 id="overview-heading" className="text-lg font-semibold">
              {p.overview}
            </h2>
            <p lang={lang}>{lang === "bn" ? ready.plan.summaryBn : ready.plan.summary}</p>
            {ready.provider && (
              <p className="text-xs text-muted-foreground">
                {format(p.madeBy, { provider: ready.provider, date: shortDate(ready.createdAt, lang) })}
              </p>
            )}
          </section>

          <section aria-labelledby="days-heading" className="flex flex-col gap-4">
            <h2 id="days-heading" className="text-lg font-semibold">
              {p.daysTitle}
            </h2>
            {days.map((day) => (
              <div key={day.date} className="flex flex-col gap-2">
                <h3 className={`text-sm font-semibold ${day.date === today ? "text-primary" : "text-muted-foreground"}`}>
                  {day.date === today ? p.today : `${shortWeekday(day.date, lang)}, ${shortDate(day.date, lang)}`}
                </h3>
                <TaskList tasks={day.tasks} language={lang} labels={taskLabels(t)} />
              </div>
            ))}
          </section>

          <section aria-labelledby="weeks-heading" className="flex flex-col gap-3">
            <h2 id="weeks-heading" className="text-lg font-semibold">
              {p.weeksTitle}
            </h2>
            <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ready.plan.weeks.map((week) => (
                <li key={week.week} className="flex flex-col gap-2 rounded-2xl border p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{format(p.week, { n: week.week })}</p>
                  <p className="font-medium" lang={lang}>
                    {lang === "bn" ? week.focusBn : week.focus}
                  </p>
                  <ul className="list-disc pl-5 text-sm text-muted-foreground" lang={lang}>
                    {(lang === "bn" ? week.goalsBn : week.goals).map((goal, i) => (
                      <li key={`${week.week}-${i}`}>{goal}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          {!writing && createButton(p.regenerate, "outline")}
        </>
      )}
    </>
  );
}
