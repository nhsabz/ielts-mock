import Link from "next/link";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { progressByTest, type TestStatus } from "@/lib/attempts/status";
import { requireUser } from "@/lib/auth/require-user";
import { DIFFICULTIES, TEST_TYPES } from "@/lib/content/schema";
import { listOwnAttempts } from "@/lib/db/attempts";
import { listTests } from "@/lib/db/content";
import { format } from "@/lib/i18n";

const STATUSES = ["not_started", "in_progress", "completed"] as const;

const filtersSchema = z.object({
  type: z.enum(TEST_TYPES).optional().catch(undefined),
  difficulty: z.enum(DIFFICULTIES).optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
});

type Props = {
  skill: "reading" | "listening" | "writing" | "speaking";
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Library of tests for one skill, with filters (a plain GET form, so it works without JavaScript). */
export async function TestLibrary({ skill, searchParams }: Props) {
  const { user, t } = await requireUser();
  const raw = await searchParams;
  const filters = filtersSchema.parse({
    type: typeof raw.type === "string" ? raw.type : undefined,
    difficulty: typeof raw.difficulty === "string" ? raw.difficulty : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
  });

  const [tests, attempts] = await Promise.all([listTests(skill), listOwnAttempts(user, skill)]);
  const progress = progressByTest(attempts);
  const statusOf = (id: string): TestStatus => progress.get(id)?.status ?? "not_started";

  const visible = tests.filter(
    (test) =>
      (!filters.type || test.type === filters.type) &&
      (!filters.difficulty || test.difficulty === filters.difficulty) &&
      (!filters.status || statusOf(test.id) === filters.status),
  );

  const statusLabel: Record<TestStatus, string> = {
    not_started: t.library.notStarted,
    in_progress: t.library.inProgress,
    completed: t.library.completed,
  };
  const difficultyLabel = { easy: t.library.easy, medium: t.library.medium, hard: t.library.hard };
  const typeLabel = { academic: t.onboarding.academic, general: t.onboarding.general };
  const skillName = t.skills[skill].name;

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{format(t.library.heading, { skill: skillName })}</h1>
        <p className="text-muted-foreground">{t.library.intro}</p>
      </header>

      {skill === "writing" && (
        <Link href="/writing/custom" className="flex flex-col gap-1 rounded-xl border border-primary/40 bg-primary/5 p-4 hover:bg-primary/10">
          <span className="font-semibold">{t.writing.customLink}</span>
          <span className="text-sm text-muted-foreground">{t.writing.customLinkHint}</span>
        </Link>
      )}

      {skill === "speaking" && (
        <Link href="/speaking/custom" className="flex flex-col gap-1 rounded-xl border border-primary/40 bg-primary/5 p-4 hover:bg-primary/10">
          <span className="font-semibold">{t.speaking.customLink}</span>
          <span className="text-sm text-muted-foreground">{t.speaking.customLinkHint}</span>
        </Link>
      )}

      <form method="get" aria-label={t.library.filters} className="grid gap-4 rounded-xl border p-4 sm:grid-cols-4 sm:items-end">
        <FilterSelect id="filter-type" name="type" label={t.library.testType} value={filters.type} allLabel={t.library.all}
          options={TEST_TYPES.map((v) => [v, typeLabel[v]])} />
        <FilterSelect id="filter-difficulty" name="difficulty" label={t.library.difficulty} value={filters.difficulty} allLabel={t.library.all}
          options={DIFFICULTIES.map((v) => [v, difficultyLabel[v]])} />
        <FilterSelect id="filter-status" name="status" label={t.library.status} value={filters.status} allLabel={t.library.all}
          options={STATUSES.map((v) => [v, statusLabel[v]])} />
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">{t.library.apply}</Button>
          <Link href={`/${skill}`} className={buttonVariants({ variant: "ghost" })}>{t.library.reset}</Link>
        </div>
      </form>

      {tests.length === 0 ? (
        <p className="text-muted-foreground">{t.library.noTests}</p>
      ) : visible.length === 0 ? (
        <p className="text-muted-foreground">{t.library.empty}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {visible.map((test) => {
            const p = progress.get(test.id);
            return (
              <li key={test.id}>
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle>
                      <h2 className="text-base font-semibold">{test.title}</h2>
                    </CardTitle>
                    <CardDescription className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{typeLabel[test.type]}</Badge>
                      <Badge variant="outline">{difficultyLabel[test.difficulty]}</Badge>
                      <Badge variant="outline">{format(t.library.minutes, { n: test.durationMin })}</Badge>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm">
                      <span className="font-medium">{statusLabel[statusOf(test.id)]}</span>
                      {p?.bestBand != null && (
                        <span className="text-muted-foreground"> · {format(t.library.best, { band: p.bestBand.toFixed(1) })}</span>
                      )}
                    </p>
                    <Link
                      href={`/${skill}/${test.id}/start`}
                      className={buttonVariants({ variant: "outline" })}
                      aria-label={`${t.library.open}: ${test.title}`}
                    >
                      {t.library.open}
                    </Link>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function FilterSelect(props: {
  id: string;
  name: string;
  label: string;
  value: string | undefined;
  allLabel: string;
  options: [string, string][];
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <NativeSelect id={props.id} name={props.name} defaultValue={props.value ?? ""} className="w-full">
        <NativeSelectOption value="">{props.allLabel}</NativeSelectOption>
        {props.options.map(([value, label]) => (
          <NativeSelectOption key={value} value={value}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
