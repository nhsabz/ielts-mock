import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReadingResult } from "@/components/results/reading-result";
import { WritingResult } from "@/components/results/writing-result";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { getReadingTest, getWritingModelAnswers, getWritingTest } from "@/lib/db/content";
import { listGrading } from "@/lib/db/grading";
import { imageUrlFor } from "@/lib/db/uploads";
import { listWritingSubmissions } from "@/lib/db/writing";
import { dailyEssayLimit } from "@/lib/grading/config";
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
    // The attempt is submitted (checked above), so sample answers may be shown.
    const [test, submissions, modelAnswers] = await Promise.all([
      attempt.testId ? getWritingTest(attempt.testId) : null,
      listWritingSubmissions(user, attempt.id),
      attempt.testId ? getWritingModelAnswers(attempt.testId) : {},
    ]);
    const [withImages, grading] = await Promise.all([
      Promise.all(submissions.map(async (s) => ({ ...s, imageUrl: await imageUrlFor(s.imagePath) }))),
      listGrading(user, submissions.map((s) => s.id)),
    ]);
    const title = test?.title ?? format(t.writing.customTitle, { n: submissions[0]?.taskNo ?? 1 });
    return (
      <WritingResult
        t={t}
        attempt={attempt}
        title={title}
        submissions={withImages}
        grading={grading}
        dailyLimit={dailyEssayLimit()}
        modelAnswers={modelAnswers}
      />
    );
  }
  notFound();
}

function testScreenUrl(attempt: { id: string; skill: string; testId: string | null; mode: string }): string {
  if (attempt.skill === "writing" && attempt.mode === "custom") return `/writing/custom/${attempt.id}`;
  return attempt.testId ? `/${attempt.skill}/${attempt.testId}/test?attempt=${attempt.id}` : `/${attempt.skill}`;
}
