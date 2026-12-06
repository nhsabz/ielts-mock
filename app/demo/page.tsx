import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { GradeReport } from "@/components/grading/grade-report";
import { buttonVariants } from "@/components/ui/button";
import { demoEssay, demoPrompt, demoResult } from "@/lib/demo/writing-demo";
import { format, getDictionary } from "@/lib/i18n";
import { countWords } from "@/lib/writing/word-count";

const t = getDictionary("en");

export const metadata: Metadata = { title: t.demo.title, description: t.landing.demoText };

/** A public, static example of the Writing report, so visitors can see the feedback before signing up. */
export default function DemoPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Link href="/" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon aria-hidden className="size-4" />
        {t.demo.backHome}
      </Link>

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.demo.title}</h1>
        <p className="text-muted-foreground">{t.demo.intro}</p>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50">
          {t.demo.exampleNote}
        </p>
      </header>

      <section aria-labelledby="demo-question" className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-4">
        <h2 id="demo-question" className="text-sm font-semibold text-muted-foreground">
          {t.demo.question} · {format(t.writing.task, { n: 2 })}
        </h2>
        <p>{demoPrompt}</p>
        <p className="text-sm text-muted-foreground">{format(t.results.words, { n: countWords(demoEssay) })}</p>
      </section>

      <GradeReport t={t} taskNo={2} essay={demoEssay} result={demoResult} footnote={t.demo.footnote} />

      <section
        aria-labelledby="demo-cta"
        className="flex flex-col items-start gap-3 rounded-xl bg-primary p-5 text-primary-foreground"
      >
        <h2 id="demo-cta" className="text-lg font-semibold">
          {t.demo.ctaTitle}
        </h2>
        <p className="text-sm opacity-90">{t.demo.ctaText}</p>
        <Link href="/login" className={buttonVariants({ variant: "secondary", size: "lg" })}>
          {t.landing.getStarted}
        </Link>
      </section>
    </main>
  );
}
