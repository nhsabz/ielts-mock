import { notFound, redirect } from "next/navigation";
import { SpeakingTestLoader } from "@/components/speaking/speaking-test-loader";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { listOwnRecordings, recordingUrls } from "@/lib/db/speaking";
import { speakingTestFor } from "@/lib/speaking/attempt-test";
import { stepKey } from "@/lib/speaking/steps";

/** Loads an open Speaking attempt (from a test or a custom cue card) and its saved answers. */
export async function SpeakingScreen({ attemptId, testId }: { attemptId: string; testId: string | null }) {
  const { user, t } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt || attempt.skill !== "speaking" || attempt.testId !== testId) notFound();
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`);

  const test = await speakingTestFor(attempt);
  if (!test) notFound();
  const recordings = await listOwnRecordings(user, attempt.id);
  const urls = await recordingUrls(recordings);

  return (
    <SpeakingTestLoader
      t={t.speaking}
      testT={t.test}
      title={test.title ?? t.speaking.customTitle}
      attemptId={attempt.id}
      steps={test.steps}
      saved={recordings.flatMap((r) => {
        const url = urls.get(r.id);
        return url ? [{ key: stepKey(r), url, durationSec: r.durationSec }] : [];
      })}
    />
  );
}
