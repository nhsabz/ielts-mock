import Link from "next/link";
import { notFound } from "next/navigation";
import { startAttempt } from "@/app/attempts/actions";
import { ModeChooser } from "@/components/mode-chooser";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/require-user";
import { listOwnAttempts } from "@/lib/db/attempts";
import { getListeningTest, getReadingTest, getSpeakingTest, getWritingTest } from "@/lib/db/content";
import { format } from "@/lib/i18n";

type Props = {
  skill: "reading" | "listening" | "writing" | "speaking";
  params: Promise<{ testId: string }>;
};

/** Instructions page with the Practice / Exam choice. */
export async function TestStart({ skill, params }: Props) {
  const { testId } = await params;
  const { user, t } = await requireUser();
  const test =
    skill === "reading"
      ? await getReadingTest(testId)
      : skill === "listening"
        ? await getListeningTest(testId)
        : skill === "speaking"
          ? await getSpeakingTest(testId)
          : await getWritingTest(testId);
  if (!test) {
    notFound();
  }
  const open = (await listOwnAttempts(user, skill)).find((a) => a.testId === test.id && !a.submittedAt);
  const instructions = {
    reading: t.start.readingInstructions,
    listening: t.start.listeningInstructions,
    writing: t.start.writingInstructions,
    speaking: t.start.speakingInstructions,
  }[skill];
  const typeLabel = test.type === "academic" ? t.onboarding.academic : t.onboarding.general;

  return (
    <>
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted-foreground">{t.skills[skill].name}</p>
        <h1 className="text-2xl font-bold tracking-tight">{test.title}</h1>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{typeLabel}</Badge>
          <Badge variant="outline">{format(t.start.minutes, { n: test.durationMin })}</Badge>
          {"totalQuestions" in test && (
            <Badge variant="outline">{format(t.start.questions, { n: test.totalQuestions })}</Badge>
          )}
        </div>
      </header>

      <section aria-labelledby="instructions-heading" className="flex flex-col gap-2">
        <h2 id="instructions-heading" className="text-lg font-semibold">
          {t.start.instructionsHeading}
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          {instructions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      {open && (
        <p role="status" className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
          {t.start.continueAttempt}{" "}
          <Link href={`/${skill}/${test.id}/test?attempt=${open.id}`} className="font-medium underline underline-offset-4">
            {t.start.continueLink}
          </Link>
        </p>
      )}

      <ModeChooser
        t={t.start}
        writingT={skill === "writing" ? t.writing : undefined}
        listeningT={skill === "listening" ? t.listening : undefined}
        speakingT={skill === "speaking" ? t.speaking : undefined}
        skill={skill}
        testId={test.id}
        durationMin={test.durationMin}
        action={startAttempt}
      />
    </>
  );
}
