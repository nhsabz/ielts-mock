import { CheckIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SaveWordArea } from "@/components/vocab/save-word-area";
import type { Attempt } from "@/lib/attempts/types";
import type { QuestionGroupType } from "@/lib/content/schema";
import { minutesAndSeconds } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import type { BreakdownRow, QuestionResult } from "@/lib/scoring/types";
import { lessonForQuestionType, type Lesson } from "@/lib/study";

type Props = {
  t: Dictionary;
  attempt: Attempt;
  skill: "reading" | "listening";
  /** Null when the test has since been removed. */
  title: string | null;
  questionText: Map<number, string>;
  /** Listening only: one transcript per part, shown now that the attempt is submitted. */
  transcripts?: string[];
  /** Listening only: the recording for each part, to replay next to its transcript. */
  audioUrls?: string[];
};

const FOCUS_BELOW = 0.6;

/** Band, score and the result tabs for a Reading or Listening attempt. */
export function ScoredResult({ t, attempt, skill, title, questionText, transcripts = [], audioUrls = [] }: Props) {
  const r = t.results;
  const questions = attempt.result?.questions ?? [];
  const raw = attempt.rawScore ?? 0;
  const total = attempt.totalQuestions ?? questions.length;
  const accuracy = total > 0 ? Math.round((raw / total) * 100) : 0;
  const time = minutesAndSeconds(attempt.timeSpentSec ?? 0);
  const modeLabel = attempt.mode === "exam" ? r.exam : attempt.mode === "custom" ? r.custom : r.practice;
  const typeLabel = (type: string) => t.questionTypes[type as QuestionGroupType] ?? type;
  const partLabel = (key: string) => format(skill === "reading" ? t.test.passage : t.test.part, { n: key });
  const hasTranscripts = transcripts.some((text) => text.trim() !== "");

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">{t.skills[skill].name}</p>
        <h1 className="text-2xl font-bold tracking-tight">{title ?? r.title}</h1>
      </header>

      <section aria-label={r.title} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={r.band} value={attempt.band?.toFixed(1) ?? "–"} big testId="result-band" />
        <Stat label={r.score} value={`${raw}/${total}`} testId="result-score" />
        <Stat label={r.accuracy} value={`${accuracy}%`} />
        <Stat label={r.time} value={format(r.minutesSeconds, time)} />
      </section>
      <p className="text-sm text-muted-foreground">
        {r.mode}: {modeLabel}. {t.common.estimateNote}
        {total < 40 && <> {format(r.scaledNote, { n: total })}</>}
      </p>

      <Tabs defaultValue="breakdown" className="gap-4">
        <TabsList className="w-full overflow-x-auto">
          <TabsTrigger value="breakdown">{r.breakdown}</TabsTrigger>
          <TabsTrigger value="sheet">{r.answerSheet}</TabsTrigger>
          <TabsTrigger value="review">{r.review}</TabsTrigger>
          {hasTranscripts && <TabsTrigger value="transcript">{r.transcript}</TabsTrigger>}
        </TabsList>

        <TabsContent value="breakdown" className="flex flex-col gap-6">
          <BreakdownTable t={t} caption={skill === "reading" ? r.byPassage : r.byPart} rows={attempt.result?.byPart ?? []} label={partLabel} />
          <BreakdownTable
            t={t}
            caption={r.byType}
            rows={attempt.result?.byType ?? []}
            label={typeLabel}
            lessonFor={(key) => lessonForQuestionType(skill, key as QuestionGroupType)}
          />
          <p className="text-sm text-muted-foreground">{r.focusHint}</p>
        </TabsContent>

        <TabsContent value="sheet">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{r.answerSheet}</caption>
              <thead>
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-2">#</th>
                  <th scope="col" className="py-2 pr-2">{r.yourAnswer}</th>
                  <th scope="col" className="py-2 pr-2">{r.correctAnswer}</th>
                  <th scope="col" className="py-2"><span className="sr-only">{r.correct}</span></th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => (
                  <tr key={q.number} className="border-b last:border-b-0">
                    <th scope="row" className="py-2 pr-2 tabular-nums">{q.number}</th>
                    <td className="py-2 pr-2">{answerText(q.userAnswer) ?? <span className="text-muted-foreground">{r.noAnswer}</span>}</td>
                    <td className="py-2 pr-2">{q.correctAnswers.join(" / ")}</td>
                    <td className="py-2"><Mark t={t} correct={q.correct} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="review">
          <ol className="flex flex-col gap-4">
            {questions.map((q) => (
              <ReviewItem key={q.number} t={t} q={q} text={questionText.get(q.number)} typeLabel={typeLabel(q.type)} />
            ))}
          </ol>
        </TabsContent>

        {hasTranscripts && (
          <TabsContent value="transcript" className="flex flex-col gap-6">
            <p className="text-sm text-muted-foreground">{r.transcriptHint}</p>
            <SaveWordArea t={t.vocab} source={attempt.testId ?? "listening"}>
              {transcripts.map((text, i) =>
                text.trim() ? (
                  <section key={i} aria-labelledby={`transcript-${i}`} className="flex flex-col gap-2">
                    <h2 id={`transcript-${i}`} className="font-semibold">
                      {format(t.test.part, { n: i + 1 })}
                    </h2>
                    {audioUrls[i] && (
                      <audio
                        controls
                        preload="none"
                        src={audioUrls[i]}
                        className="w-full"
                        aria-label={format(t.test.part, { n: i + 1 })}
                      />
                    )}
                    <p className="whitespace-pre-line leading-relaxed">{text}</p>
                  </section>
                ) : null,
              )}
            </SaveWordArea>
          </TabsContent>
        )}
      </Tabs>

      <div className="flex flex-wrap gap-3">
        <Link href={`/${skill}`} className={buttonVariants()}>
          {r.tryAnother}
        </Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          {t.common.backToDashboard}
        </Link>
      </div>
    </>
  );
}

function answerText(value: QuestionResult["userAnswer"]): string | null {
  if (value === null) return null;
  return Array.isArray(value) ? value.join(", ") : value;
}

function Stat({ label, value, big, testId }: { label: string; value: string; big?: boolean; testId?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={big ? "text-3xl font-bold" : "text-xl font-semibold"} data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

function Mark({ t, correct }: { t: Dictionary; correct: boolean }) {
  return correct ? (
    <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400">
      <CheckIcon aria-hidden className="size-4" />
      <span className="sr-only">{t.results.correct}</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-destructive">
      <XIcon aria-hidden className="size-4" />
      <span className="sr-only">{t.results.incorrect}</span>
    </span>
  );
}

function BreakdownTable({
  t,
  caption,
  rows,
  label,
  lessonFor,
}: {
  t: Dictionary;
  caption: string;
  rows: BreakdownRow[];
  label: (key: string) => string;
  /** For weak question types, the lesson that teaches them. */
  lessonFor?: (key: string) => Lesson | null;
}) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="mb-2 text-left text-base font-semibold">{caption}</caption>
      <tbody>
        {rows.map((row) => {
          const share = row.total > 0 ? row.correct / row.total : 0;
          return (
            <tr key={row.key} className="border-b last:border-b-0">
              <th scope="row" className="py-2 pr-2 font-normal">
                {label(row.key)}
                {share < FOCUS_BELOW && lessonFor?.(row.key) && (
                  <Link
                    href={`/study/${lessonFor(row.key)?.slug}`}
                    className="mt-0.5 block text-xs font-medium text-primary underline underline-offset-4"
                  >
                    {format(t.study.focusLesson, { title: lessonFor(row.key)?.title.en ?? "" })}
                  </Link>
                )}
              </th>
              <td className="py-2 pr-2 text-right tabular-nums">
                {row.correct}/{row.total}
              </td>
              <td className="w-20 py-2 text-right">
                {share < FOCUS_BELOW && <Badge variant="destructive">{t.results.focus}</Badge>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ReviewItem({ t, q, text, typeLabel }: { t: Dictionary; q: QuestionResult; text?: string; typeLabel: string }) {
  const r = t.results;
  return (
    <li className="flex flex-col gap-1 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <span className="font-semibold tabular-nums">
          {r.question} {q.number}
        </span>
        <Badge variant="outline">{typeLabel}</Badge>
        <span className="ml-auto">
          <Mark t={t} correct={q.correct} />
        </span>
      </div>
      {text && <p>{text}</p>}
      <p className="text-sm">
        {r.yourAnswer}: <strong>{answerText(q.userAnswer) ?? r.noAnswer}</strong>
      </p>
      <p className="text-sm">
        {r.correctAnswer}: <strong>{q.correctAnswers.join(" / ")}</strong>
      </p>
    </li>
  );
}
