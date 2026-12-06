import { Flame } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GoalBars } from "@/components/progress/goal-bars";
import { StreakCalendar } from "@/components/progress/streak-calendar";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { format } from "@/lib/i18n";
import { loadProgress } from "@/lib/progress/load";
import { isMonth, monthOf } from "@/lib/progress/streak";
import { XP_RULES } from "@/lib/progress/xp";

export const metadata: Metadata = { title: "Streak and XP" };

export default function StreakPage({ searchParams }: PageProps<"/streak">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Streak searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Streak({ searchParams }: Pick<PageProps<"/streak">, "searchParams">) {
  const { user, profile, t } = await requireUser();
  const m = t.motivation;
  const progress = await loadProgress(user, await serverNow());
  const { month: requested } = await searchParams;
  const currentMonth = monthOf(progress.today);
  const month = isMonth(requested) && requested <= currentMonth ? requested : currentMonth;
  const days = (n: number) => format(n === 1 ? m.oneDay : m.days, { n });

  const stats = [
    { label: m.xpTotal, value: String(progress.xpTotal), testId: "xp-total" },
    { label: m.xpToday, value: String(progress.xpToday), testId: "xp-today" },
    { label: m.streak, value: days(progress.streak.current), testId: "streak-current" },
    { label: m.bestStreak, value: days(progress.streak.best), testId: "streak-best" },
  ];

  return (
    <>
      <header className="flex flex-col gap-3 rounded-3xl border bg-gradient-to-br from-amber-500/15 via-primary/5 to-transparent p-6">
        <Link href="/dashboard" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t.common.backToDashboard}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Flame aria-hidden="true" className="size-6 text-amber-600" />
          {m.title}
        </h1>
        <p className="text-muted-foreground">{m.intro}</p>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.testId} className="flex flex-col gap-1 rounded-2xl border p-4">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="text-2xl font-bold tabular-nums" data-testid={s.testId}>
              {s.value}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="goals-heading" className="flex flex-col gap-3 rounded-2xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="goals-heading" className="font-semibold">
            {m.goalsTitle}
          </h2>
          <Link href="/settings#goals" className={buttonVariants({ variant: "outline", size: "sm" })}>
            {m.editGoals}
          </Link>
        </div>
        <GoalBars t={m} goals={progress.goals} done={progress.done} />
      </section>

      <StreakCalendar
        t={m}
        language={profile.language}
        month={month}
        currentMonth={currentMonth}
        today={progress.today}
        xpByDay={progress.xpByDay}
      />

      <section aria-labelledby="rules-heading" className="flex flex-col gap-2">
        <h2 id="rules-heading" className="text-lg font-semibold">
          {m.rulesTitle}
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>{format(m.rules.objectiveTest, { xp: XP_RULES.objectiveTest })}</li>
          <li>{format(m.rules.productiveTest, { xp: XP_RULES.productiveTest })}</li>
          <li>{format(m.rules.diagnostic, { xp: XP_RULES.diagnostic })}</li>
          <li>{format(m.rules.studyTask, { xp: XP_RULES.studyTask })}</li>
          <li>{format(m.rules.flashcard, { xp: XP_RULES.flashcard, cap: XP_RULES.flashcardDailyCap })}</li>
        </ul>
        <p className="text-sm text-muted-foreground">{m.streakRule}</p>
      </section>
    </>
  );
}
