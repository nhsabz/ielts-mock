import { Flame } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ContinueDiagnosticBanner } from "@/components/diagnostic/continue-banner";
import { ScoredResult } from "@/components/results/scored-result";
import { SpeakingResult } from "@/components/results/speaking-result";
import { WritingResult } from "@/components/results/writing-result";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import {
  getListeningTest,
  getListeningTranscripts,
  getReadingTest,
  getWritingModelAnswers,
  getWritingTest,
} from "@/lib/db/content";
import type { PublicGroup } from "@/lib/content/public";
import { listGrading } from "@/lib/db/grading";
import { listOwnRecordings, recordingUrls } from "@/lib/db/speaking";
import { getSpeakingGrading } from "@/lib/db/speaking-grading";
import { imageUrlFor } from "@/lib/db/uploads";
import { listWritingSubmissions } from "@/lib/db/writing";
import { dailyEssayLimit, dailySpeakingLimit } from "@/lib/grading/config";
import { speakingTestFor } from "@/lib/speaking/attempt-test";
import { stepKey } from "@/lib/speaking/steps";
import { format } from "@/lib/i18n";
import { xpForTest } from "@/lib/progress/xp";

export const metadata: Metadata = { title: "Your result" };

export default function ResultPage({ params }: PageProps<"/results/[attemptId]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={null}>
        <DiagnosticBanner params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <XpEarned params={params} />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Result params={params} />
      </Suspense>
    </main>
  );
}

async function DiagnosticBanner({ params }: Pick<PageProps<"/results/[attemptId]">, "params">) {
  const { attemptId } = await params;
  return <ContinueDiagnosticBanner attemptId={attemptId} />;
}

/** SPEC 3.9: every result shows the XP it earned. */
async function XpEarned({ params }: Pick<PageProps<"/results/[attemptId]">, "params">) {
  const { attemptId } = await params;
  const { user, t } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt?.submittedAt) return null;
  return (
    <p className="flex items-center gap-2 self-start rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold" data-testid="xp-earned">
      <Flame aria-hidden="true" className="size-4 text-amber-600" />
      {t.motivation.xpEarnedLabel}: {format(t.motivation.xpEarned, { xp: xpForTest(attempt.skill) })}
    </p>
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
    const groups = test?.passages.flatMap((p) => p.groups) ?? [];
    return (
      <ScoredResult t={t} attempt={attempt} skill="reading" title={test?.title ?? null} questionText={textByNumber(groups)} />
    );
  }
  if (attempt.skill === "listening") {
    // Submitted (checked above), so the transcripts may be shown.
    const [test, transcripts] = await Promise.all([
      attempt.testId ? getListeningTest(attempt.testId) : null,
      attempt.testId ? getListeningTranscripts(attempt.testId) : [],
    ]);
    const groups = test?.parts.flatMap((p) => p.groups) ?? [];
    return (
      <ScoredResult
        t={t}
        attempt={attempt}
        skill="listening"
        title={test?.title ?? null}
        questionText={textByNumber(groups)}
        transcripts={transcripts}
        audioUrls={test?.parts.map((p) => p.audioUrl) ?? []}
      />
    );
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
  if (attempt.skill === "speaking") {
    const [test, recordings, grading] = await Promise.all([
      speakingTestFor(attempt),
      listOwnRecordings(user, attempt.id),
      getSpeakingGrading(user, attempt.id),
    ]);
    const urls = await recordingUrls(recordings);
    return (
      <SpeakingResult
        t={t}
        attempt={attempt}
        title={test?.title ?? t.speaking.customTitle}
        answers={recordings.map((r) => ({
          id: stepKey(r),
          partNo: r.partNo,
          question: r.question,
          durationSec: r.durationSec,
          url: urls.get(r.id),
        }))}
        grading={grading}
        dailyLimit={dailySpeakingLimit()}
      />
    );
  }
  notFound();
}

function textByNumber(groups: PublicGroup[]): Map<number, string> {
  return new Map(groups.flatMap((g) => g.questions.map((q) => [q.number, q.text] as const)));
}

function testScreenUrl(attempt: { id: string; skill: string; testId: string | null; mode: string }): string {
  if (attempt.skill === "writing" && attempt.mode === "custom") return `/writing/custom/${attempt.id}`;
  if (attempt.skill === "speaking" && attempt.mode === "custom") return `/speaking/custom/${attempt.id}`;
  return attempt.testId ? `/${attempt.skill}/${attempt.testId}/test?attempt=${attempt.id}` : `/${attempt.skill}`;
}
