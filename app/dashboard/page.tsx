import { BookOpen, Keyboard, MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TodaysTasks } from "@/components/plan/todays-tasks";
import { PracticeChart } from "@/components/progress/practice-chart";
import { ResultsList } from "@/components/progress/results-list";
import { StreakCard } from "@/components/progress/streak-card";
import { WeakTypes } from "@/components/progress/weak-types";
import { SkillCard } from "@/components/skill-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { daysUntilExam, todayIsoDate } from "@/lib/dates/exam-countdown";
import { serverNow } from "@/lib/dates/server-time";
import { getProfile } from "@/lib/db/profiles";
import { loadReportRows } from "@/lib/db/reports";
import { format, getDictionary, type Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile/schema";
import { homeDate, latestBands, overallEstimate, practiceMinutes, weakQuestionTypes } from "@/lib/reports/summary";
import { SKILLS } from "@/lib/skills";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8">
      <Suspense
        fallback={
          <p className="text-muted-foreground">{getDictionary("en").dashboard.loading}</p>
        }
      >
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  const profile = await getProfile(user.id);
  if (!profile) {
    redirect("/onboarding");
  }

  // The countdown depends on today's date, so this part must render per request.
  await connection();
  const today = todayIsoDate();
  const t = getDictionary(profile.language);
  const name = profile.displayName ?? user.displayName;
  const [rows, now] = await Promise.all([loadReportRows(user, t), serverNow()]);
  const latest = latestBands(rows);
  const estimate = overallEstimate(latest);
  const practice = practiceMinutes(rows, now);
  const weak = weakQuestionTypes(rows, now);
  const p = t.progress;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">
          {name ? format(t.dashboard.greeting, { name }) : t.dashboard.greetingNoName}
        </h1>
        <div className="flex flex-wrap items-center gap-1">
          <Link href="/plan" className={buttonVariants({ variant: "ghost" })}>
            {t.plan.link}
          </Link>
          <Link href="/tutor" className={buttonVariants({ variant: "ghost" })}>
            {t.tutor.link}
          </Link>
          <Link href="/reports" className={buttonVariants({ variant: "ghost" })}>
            {t.reports.link}
          </Link>
          <Link href="/settings" className={buttonVariants({ variant: "ghost" })}>
            {t.settings.link}
          </Link>
          <form action={signOut}>
            <Button type="submit" variant="ghost">
              {t.dashboard.signOut}
            </Button>
          </form>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="sm" className="bg-gradient-to-br from-primary/20 to-primary/5 sm:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">{p.currentEstimate}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums" data-testid="overall-estimate">
              {estimate ? estimate.band.toFixed(1) : "–"}
            </p>
            {estimate ? (
              <>
                <div className="h-2 overflow-hidden rounded-full bg-background" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, (estimate.band / profile.targetBand) * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{format(p.basedOn, { n: estimate.skills })}</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">{p.noEstimate}</p>
            )}
          </CardContent>
        </Card>
        <StatCard label={t.dashboard.targetBand} value={profile.targetBand.toFixed(1)} />
        <StatCard
          label={t.dashboard.testType}
          value={profile.testType === "academic" ? t.onboarding.academic : t.onboarding.general}
        />
        <StatCard label={t.dashboard.examCountdown} value={examCountdownText(profile, today, t)} />
      </section>

      <StreakCard user={user} t={t} now={now} />

      <TodaysTasks user={user} t={t} language={profile.language} today={homeDate(now)} />

      <section aria-labelledby="skills-heading" className="flex flex-col gap-4">
        <h2 id="skills-heading" className="text-lg font-semibold">
          {t.dashboard.skillsHeading}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {SKILLS.map((skill) => (
            <SkillCard
              key={skill}
              skill={skill}
              name={t.skills[skill].name}
              description={t.skills[skill].description}
              practiseLabel={t.dashboard.practise}
              band={{ value: latest[skill]?.band ?? null, label: p.latestBand, none: p.noBandYet }}
            />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PracticeChart t={t} total={practice.total} byDay={practice.byDay} language={profile.language} />
        <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="recent-heading" className="text-lg font-semibold">
              {p.lastResults}
            </h2>
            {rows.length > 0 && (
              <Link href="/reports" className="text-sm font-medium text-primary underline underline-offset-4">
                {p.seeAll}
              </Link>
            )}
          </div>
          {rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{p.noResults}</p>
          ) : (
            <ResultsList t={t} rows={rows.slice(0, 5)} language={profile.language} />
          )}
        </section>
      </div>

      <WeakTypes t={t} weak={weak} />

      <Link
        href="/study"
        className="group flex items-center gap-4 rounded-2xl border bg-gradient-to-r from-primary/15 to-transparent p-4 outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <BookOpen className="size-5" />
        </span>
        <span className="flex flex-col">
          <span className="font-semibold group-hover:underline">{t.study.dashboardLink}</span>
          <span className="text-sm text-muted-foreground">{t.study.dashboardHint}</span>
        </span>
      </Link>

      <Link
        href="/tutor"
        className="group flex items-center gap-4 rounded-2xl border bg-gradient-to-r from-primary/15 to-transparent p-4 outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
        data-testid="dashboard-tutor"
      >
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <MessagesSquare className="size-5" />
        </span>
        <span className="flex flex-col">
          <span className="font-semibold group-hover:underline">{t.tutor.title}</span>
          <span className="text-sm text-muted-foreground">{t.tutor.dashboardHint}</span>
        </span>
      </Link>

      <Link
        href="/typing"
        className="group flex items-center gap-4 rounded-2xl border bg-gradient-to-r from-primary/15 to-transparent p-4 outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
        data-testid="dashboard-typing"
      >
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Keyboard className="size-5" />
        </span>
        <span className="flex flex-col">
          <span className="font-semibold group-hover:underline">{t.typing.title}</span>
          <span className="text-sm text-muted-foreground">{t.typing.dashboardHint}</span>
        </span>
      </Link>

      <p className="text-sm text-muted-foreground">{t.common.estimateNote}</p>
    </>
  );
}

function examCountdownText(profile: Profile, today: string, t: Dictionary): string {
  if (!profile.examDate) {
    return t.dashboard.noExamDate;
  }
  const days = daysUntilExam(profile.examDate, today);
  if (days < 0) return t.dashboard.examPassed;
  if (days === 0) return t.dashboard.examToday;
  if (days === 1) return t.dashboard.examTomorrow;
  return format(t.dashboard.examInDays, { days });
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
