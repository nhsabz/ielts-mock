"use client";

import { AlertTriangle, CheckCircle2, Lightbulb, MessageSquareQuote, ListOrdered } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Bi, Lesson } from "@/lib/study";

type Mode = "en" | "bn" | "both";
const STORAGE_KEY = "study-language";

type Labels = {
  language: string;
  english: string;
  bangla: string;
  both: string;
  keyPoints: string;
  steps: string;
  example: string;
  phrases: string;
  mistakes: string;
};

/** Shows a text in the chosen language; "both" puts the Bangla under the English. */
function Text({ value, mode, className }: { value: Bi; mode: Mode; className?: string }) {
  if (mode === "en") return <span className={className}>{value.en}</span>;
  if (mode === "bn") return <span lang="bn" className={className}>{value.bn}</span>;
  return (
    <span className={`flex flex-col gap-0.5 ${className ?? ""}`}>
      <span>{value.en}</span>
      <span lang="bn" className="text-sm text-muted-foreground">
        {value.bn}
      </span>
    </span>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold">
        <span aria-hidden="true" className="text-primary">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The body of a lesson with an English / Bangla / both switch (remembered on this device). */
export function LessonView({ lesson, labels }: { lesson: Lesson; labels: Labels }) {
  const [mode, setMode] = useState<Mode>("both");
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    // Reads the saved choice after hydration, so the server HTML and first render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "en" || saved === "bn" || saved === "both") setMode(saved);
  }, []);
  const choose = (next: Mode) => {
    setMode(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  };

  return (
    <div className="flex flex-col gap-8">
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">{labels.language}</legend>
        <span aria-hidden="true" className="text-sm text-muted-foreground">
          {labels.language}:
        </span>
        <div className="inline-flex rounded-lg border p-0.5">
          {(
            [
              ["en", labels.english],
              ["bn", labels.bangla],
              ["both", labels.both],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="cursor-pointer rounded-md px-3 py-1.5 text-sm has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="study-language"
                value={value}
                checked={mode === value}
                onChange={() => choose(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <Section icon={<Lightbulb className="size-5" />} title={labels.keyPoints}>
        <ul className="grid gap-3">
          {lesson.points.map((point, i) => (
            <li key={i} className="flex gap-3 rounded-xl border bg-card p-3">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <Text value={point} mode={mode} />
            </li>
          ))}
        </ul>
      </Section>

      {lesson.steps && (
        <Section icon={<ListOrdered className="size-5" />} title={labels.steps}>
          <ol className="relative flex flex-col gap-4 border-l-2 border-primary/30 pl-6">
            {lesson.steps.map((step, i) => (
              <li key={i} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[2.15rem] flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
                >
                  {i + 1}
                </span>
                <Text value={step} mode={mode} />
              </li>
            ))}
          </ol>
        </Section>
      )}

      {lesson.example && (
        <Section icon={<MessageSquareQuote className="size-5" />} title={`${labels.example}: ${mode === "bn" ? lesson.example.title.bn : lesson.example.title.en}`}>
          <div className="flex flex-col gap-2 rounded-xl border-l-4 border-primary bg-muted/40 p-4 font-mono text-sm leading-relaxed">
            {lesson.example.lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </Section>
      )}

      {lesson.phrases && (
        <Section icon={<MessageSquareQuote className="size-5" />} title={labels.phrases}>
          <dl className="grid gap-2 sm:grid-cols-2">
            {lesson.phrases.map((item) => (
              <div key={item.phrase} className="flex flex-col gap-1 rounded-xl border p-3">
                <dt className="font-semibold">{item.phrase}</dt>
                <dd className="text-sm text-muted-foreground">
                  <Text value={item.meaning} mode={mode} />
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      <Section icon={<AlertTriangle className="size-5" />} title={labels.mistakes}>
        <ul className="grid gap-3">
          {lesson.mistakes.map((mistake, i) => (
            <li key={i} className="flex gap-3 rounded-xl border border-red-200 bg-red-50/60 p-3 dark:border-red-900 dark:bg-red-950/30">
              <span aria-hidden="true" className="font-bold text-red-700 dark:text-red-400">
                ✗
              </span>
              <Text value={mistake} mode={mode} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
