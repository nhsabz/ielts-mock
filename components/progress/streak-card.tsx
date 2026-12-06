import { BookA, Flame } from "lucide-react";
import Link from "next/link";
import type { AuthUser } from "@/lib/auth/session";
import { getProgress } from "@/lib/db/vocab";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { loadProgress } from "@/lib/progress/load";
import { dueCount } from "@/lib/vocab/queue";
import { GoalBars } from "./goal-bars";

/** Dashboard card: streak, XP, today's goals and flashcards due. */
export async function StreakCard({ user, t, now }: { user: AuthUser; t: Dictionary; now: number }) {
  const m = t.motivation;
  const [progress, cards] = await Promise.all([loadProgress(user, now), getProgress(user)]);
  const due = dueCount(cards, progress.today);
  const streak = progress.streak.current;

  return (
    <section aria-labelledby="streak-heading" className="grid gap-4 rounded-2xl border p-4 md:grid-cols-2" data-testid="streak-card">
      <div className="flex flex-col gap-3">
        <h2 id="streak-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Flame aria-hidden="true" className="size-5 text-amber-600" />
          <span data-testid="dashboard-streak">{streak > 0 ? format(streak === 1 ? m.streakOne : m.streakMany, { n: streak }) : m.streakNone}</span>
        </h2>
        <p className="text-sm text-muted-foreground" data-testid="dashboard-xp">
          {format(m.xpSummary, { total: progress.xpTotal, today: progress.xpToday })}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium">
          <Link href="/streak" className="text-primary underline underline-offset-4">
            {m.seeCalendar}
          </Link>
          <Link href="/vocabulary" className="flex items-center gap-1 text-primary underline underline-offset-4" data-testid="dashboard-vocab">
            <BookA aria-hidden="true" className="size-4" />
            {due > 0 ? format(t.vocab.dashboardDue, { n: due }) : t.vocab.dashboardLink}
          </Link>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted-foreground">{m.goalsTitle}</h3>
        <GoalBars t={m} goals={progress.goals} done={progress.done} />
      </div>
    </section>
  );
}
