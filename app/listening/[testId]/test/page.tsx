import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ListeningTestLoader } from "@/components/listening/listening-test-loader";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { getListeningTest } from "@/lib/db/content";
import { serverNow } from "@/lib/dates/server-time";

export const metadata: Metadata = { title: "Listening test" };

export default function ListeningTestPage({ params, searchParams }: PageProps<"/listening/[testId]/test">) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">…</p>}>
      <ListeningTestScreen params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ListeningTestScreen({
  params,
  searchParams,
}: Pick<PageProps<"/listening/[testId]/test">, "params" | "searchParams">) {
  const { testId } = await params;
  const { attempt: attemptId } = await searchParams;
  if (typeof attemptId !== "string") redirect(`/listening/${testId}/start`);

  const { user, t } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt || attempt.skill !== "listening" || attempt.testId !== testId) notFound();
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`);

  const test = await getListeningTest(testId);
  if (!test) notFound();

  return (
    <ListeningTestLoader
      t={t.test}
      lt={t.listening}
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
