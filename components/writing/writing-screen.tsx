import { notFound, redirect } from "next/navigation";
import { WritingTestLoader } from "@/components/writing/writing-test-loader";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnAttempt } from "@/lib/db/attempts";
import { serverNow } from "@/lib/dates/server-time";
import { format } from "@/lib/i18n";
import { writingTasksFor } from "@/lib/writing/tasks";

type Props = {
  attemptId: string;
  /** Set for a test from the library; null for a custom question. */
  testId: string | null;
};

/** Loads a Writing attempt (test or custom question) and shows the test screen. */
export async function WritingScreen({ attemptId, testId }: Props) {
  const { user, t } = await requireUser();
  const attempt = await getOwnAttempt(user, attemptId);
  if (!attempt || attempt.skill !== "writing" || attempt.testId !== testId) notFound();
  if (attempt.submittedAt) redirect(`/results/${attempt.id}`);

  const loaded = await writingTasksFor(attempt);
  if (!loaded) notFound();
  const firstTask = loaded.tasks[0]?.taskNo ?? 1;

  return (
    <WritingTestLoader
      t={t.test}
      tw={t.writing}
      title={loaded.title ?? format(t.writing.customTitle, { n: firstTask })}
      tasks={loaded.tasks}
      serverNow={await serverNow()}
      attempt={{
        id: attempt.id,
        timed: attempt.timed,
        durationMin: attempt.durationMin,
        startedAt: attempt.startedAt,
        answers: attempt.answers,
        state: attempt.state,
      }}
    />
  );
}
