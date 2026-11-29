import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReadingResult } from "@/components/results/reading-result";
import { WritingResult } from "@/components/results/writing-result";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { getReadingTest, getWritingTest } from "@/lib/db/content";
import { imageUrlFor } from "@/lib/db/uploads";
import { listWritingSubmissions } from "@/lib/db/writing";
import { format } from "@/lib/i18n";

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
    redirect(testScreenUrl(attempt));
  }

  if (attempt.skill === "reading") {
    const test = attempt.testId ? await getReadingTest(attempt.testId) : null;
    return <ReadingResult t={t} attempt={attempt} test={test} />;
  }
  if (attempt.skill === "writing") {
    const [test, submissions] = await Promise.all([
      attempt.testId ? getWritingTest(attempt.testId) : null,
      listWritingSubmissions(user, attempt.id),
    ]);
    const withImages = await Promise.all(submissions.map(async (s) => ({ ...s, imageUrl: await imageUrlFor(s.imagePath) })));
    const title = test?.title ?? format(t.writing.customTitle, { n: submissions[0]?.taskNo ?? 1 });
    return <WritingResult t={t} attempt={attempt} title={title} submissions={withImages} />;
  }
  notFound();
}

function testScreenUrl(attempt: { id: string; skill: string; testId: string | null; mode: string }): string {
  if (attempt.skill === "writing" && attempt.mode === "custom") return `/writing/custom/${attempt.id}`;
  return attempt.testId ? `/${attempt.skill}/${attempt.testId}/test?attempt=${attempt.id}` : `/${attempt.skill}`;
}
