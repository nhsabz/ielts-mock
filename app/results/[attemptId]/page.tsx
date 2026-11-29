import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReadingResult } from "@/components/results/reading-result";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { getReadingTest } from "@/lib/db/content";

export const metadata: Metadata = { title: "Your result" };

export default function ResultPage({ params }: PageProps<"/results/[attemptId]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Result params={params} />
      </Suspense>
    </main>
  );
}

async function Result({ params }: Pick<PageProps<"/results/[attemptId]">, "params">) {
  const { attemptId } = await params;
  const { user, t } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt) notFound();
  if (!attempt.submittedAt) {
    redirect(attempt.testId ? `/${attempt.skill}/${attempt.testId}/test?attempt=${attempt.id}` : `/${attempt.skill}`);
  }

  if (attempt.skill === "reading") {
    const test = attempt.testId ? await getReadingTest(attempt.testId) : null;
    return <ReadingResult t={t} attempt={attempt} test={test} />;
  }
  notFound();
}
