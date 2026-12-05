import { ArrowLeft, ArrowRight, Clock, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonView } from "@/components/study/lesson-view";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { handoutLinks } from "@/lib/db/study";
import { format, getDictionary } from "@/lib/i18n";
import { LESSONS, getLesson, neighbours, practiceHref, type Lesson } from "@/lib/study";
import { SKILL_STYLE } from "@/lib/study/skill-style";

const t = getDictionary("en");
const tBn = getDictionary("bn");

export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({ params }: PageProps<"/study/[slug]">): Promise<Metadata> {
  const lesson = getLesson((await params).slug);
  return lesson ? { title: lesson.title.en, description: lesson.summary.en } : { title: t.study.title };
}

export default function LessonPage({ params }: PageProps<"/study/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <LessonContent params={params} />
      </Suspense>
    </main>
  );
}

async function LessonContent({ params }: Pick<PageProps<"/study/[slug]">, "params">) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const { previous, next } = neighbours(slug);
  const style = SKILL_STYLE[lesson.skill];
  const skillName = t.skills[lesson.skill].name;

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/study" className="underline-offset-4 hover:underline">
          {t.study.title}
        </Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/study#${lesson.skill}`} className="underline-offset-4 hover:underline">
          {skillName}
        </Link>
      </nav>

      <header className={`flex flex-col gap-3 rounded-3xl border bg-gradient-to-br ${style.band} to-transparent p-6`}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${style.badge}`}>{skillName}</span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock aria-hidden="true" className="size-4" />
            {format(t.study.minutes, { n: lesson.minutes })}
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{lesson.title.en}</h1>
        {lesson.title.bn !== lesson.title.en && (
          <p lang="bn" className="-mt-2 text-lg font-medium text-muted-foreground">
            {lesson.title.bn}
          </p>
        )}
        <p className="text-lg leading-relaxed">{lesson.summary.en}</p>
        <p lang="bn" className="leading-relaxed text-muted-foreground">
          {lesson.summary.bn}
        </p>
      </header>

      <LessonView
        lesson={lesson}
        labels={{
          language: t.study.language,
          english: t.study.english,
          bangla: t.study.bangla,
          both: t.study.both,
          keyPoints: t.study.keyPoints,
          steps: t.study.steps,
          example: t.study.example,
          phrases: t.study.phrases,
          mistakes: t.study.mistakes,
        }}
      />

      <section className="flex flex-col gap-3 rounded-2xl border bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">{format(t.study.practise, { skill: skillName })}</p>
          <p className="text-sm text-muted-foreground">{t.study.practiseHint}</p>
          <p lang="bn" className="text-sm text-muted-foreground">
            {tBn.study.practiseHint}
          </p>
        </div>
        <Link href={practiceHref(lesson)} className={buttonVariants({ size: "lg" })}>
          {format(t.study.practise, { skill: skillName })}
        </Link>
      </section>

      {lesson.handouts && lesson.handouts.length > 0 && (
        <Suspense fallback={null}>
          <Handouts lesson={lesson} />
        </Suspense>
      )}

      <nav aria-label={t.study.allLessons} className="grid gap-3 sm:grid-cols-2">
        {previous ? (
          <Link href={`/study/${previous.slug}`} className="flex flex-col gap-1 rounded-xl border p-3 hover:bg-muted/50">
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              {t.study.previous}
            </span>
            <span className="font-medium">{previous.title.en}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/study/${next.slug}`} className="flex flex-col items-end gap-1 rounded-xl border p-3 text-right hover:bg-muted/50">
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              {t.study.next}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </span>
            <span className="font-medium">{next.title.en}</span>
          </Link>
        )}
      </nav>
    </>
  );
}

/** Links to the original PDFs, only for signed-in users. */
async function Handouts({ lesson }: { lesson: Lesson }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        <FileText aria-hidden="true" className="size-4" />
        {t.study.signInForHandouts}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          {t.study.signIn}
        </Link>
      </p>
    );
  }
  const links = await handoutLinks(lesson.handouts ?? []);
  if (links.length === 0) return null;
  return (
    <section aria-labelledby="handouts" className="flex flex-col gap-2 rounded-xl border p-4">
      <h2 id="handouts" className="font-semibold">
        {t.study.handouts}
      </h2>
      <p className="text-sm text-muted-foreground">{t.study.handoutsHint}</p>
      <ul className="flex flex-wrap gap-2">
        {links.map((href, i) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <FileText aria-hidden="true" />
              {format(t.study.handout, { n: i + 1 })}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
