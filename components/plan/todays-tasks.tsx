import { CalendarCheck, Compass } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { AuthUser } from "@/lib/auth/session";
import { getLatestDiagnostic } from "@/lib/db/diagnostic";
import { getPlans } from "@/lib/db/study-plan";
import type { Dictionary } from "@/lib/i18n";
import { loadTaskViews, taskLabels } from "@/lib/plan/load";
import { OVERDUE_DAYS, shiftDate, todaysTasks } from "@/lib/plan/tasks";
import { TaskList } from "./task-list";

type Props = { user: AuthUser; t: Dictionary; language: "en" | "bn"; today: string };

/** Dashboard card: today's study tasks, or a way to get a plan. */
export async function TodaysTasks({ user, t, language, today }: Props) {
  const p = t.plan;
  const [{ latest, ready }, diagnostic] = await Promise.all([getPlans(user), getLatestDiagnostic(user)]);
  const writing = latest?.status === "queued" || latest?.status === "running";

  if (!ready) {
    const open = diagnostic && !diagnostic.completedAt;
    return (
      <section aria-labelledby="today-heading" className="flex flex-col gap-3 rounded-2xl border bg-gradient-to-r from-primary/15 to-transparent p-4">
        <h2 id="today-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Compass aria-hidden="true" className="size-5 text-primary" />
          {writing ? p.todayTitle : t.diagnostic.dashboardTitle}
        </h2>
        {writing ? (
          <p role="status" className="text-sm text-muted-foreground">
            {p.creating}
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{t.diagnostic.dashboardHint}</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/diagnostic" className={buttonVariants()}>
                {open ? t.diagnostic.dashboardContinue : t.diagnostic.dashboardCta}
              </Link>
              <Link href="/plan" className={buttonVariants({ variant: "outline" })}>
                {p.link}
              </Link>
            </div>
          </>
        )}
      </section>
    );
  }

  const tasks = await loadTaskViews(user, ready, shiftDate(today, -OVERDUE_DAYS), today);
  const view = todaysTasks(tasks, today);
  const labels = taskLabels(t);
  const allDone = view.today.length > 0 && view.today.every((task) => task.done);

  return (
    <section aria-labelledby="today-heading" className="flex flex-col gap-3 rounded-2xl border p-4" data-testid="todays-tasks">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="today-heading" className="flex items-center gap-2 text-lg font-semibold">
          <CalendarCheck aria-hidden="true" className="size-5 text-primary" />
          {p.todayTitle}
        </h2>
        <Link href="/plan" className="text-sm font-medium text-primary underline underline-offset-4">
          {p.seePlan}
        </Link>
      </div>
      {writing && (
        <p role="status" className="text-sm text-muted-foreground">
          {p.creating}
        </p>
      )}
      {view.today.length === 0 ? (
        <p className="text-sm text-muted-foreground">{p.todayEmpty}</p>
      ) : (
        <TaskList tasks={view.today} language={language} labels={labels} />
      )}
      {allDone && <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{p.allDone}</p>}
      {view.overdue.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-muted-foreground">{p.overdue}</h3>
          <TaskList tasks={view.overdue} language={language} labels={labels} />
        </>
      )}
    </section>
  );
}
