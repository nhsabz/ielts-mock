import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReadingTestLoader } from "@/components/reading/reading-test-loader";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { getReadingTest } from "@/lib/db/content";
import { serverNow } from "@/lib/dates/server-time";

export const metadata: Metadata = { title: "Reading test" };

export default function ReadingTestPage({ params, searchParams }: PageProps<"/reading/[testId]/test">) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">…</p>}>
      <ReadingTestScreen params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ReadingTestScreen({
  params,
  searchParams,
}: Pick<PageProps<"/reading/[testId]/test">, "params" | "searchParams">) {
  const { testId } = await params;
  const { attempt: attemptId } = await searchParams;
  if (typeof attemptId !== "string") redirect(`/reading/${testId}/start`);

  const { user, t } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt || attempt.skill !== "reading" || attempt.testId !== testId) notFound();
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`);

  const test = await getReadingTest(testId);
  if (!test) notFound();

  return (
    <ReadingTestLoader
      t={t.test}
      vocabT={t.vocab}
      test={test}
      serverNow={await serverNow()}
      attempt={{
        id: attempt.id,
        mode: attempt.mode,
        timed: attempt.timed,
        durationMin: attempt.durationMin,
        startedAt: attempt.startedAt,
        answers: attempt.answers,
        state: attempt.state,
      }}
    />
  );
}
