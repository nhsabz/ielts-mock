import { BookOpen, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { LESSONS, lessonsFor, studySkills } from "@/lib/study";
import { SKILL_STYLE } from "@/lib/study/skill-style";

export const metadata: Metadata = {
  title: "Study",
  description: "Free IELTS lessons for every question type, in English and Bangla.",
};

const t = getDictionary("en");
const tBn = getDictionary("bn");

/** Public lesson library: no sign-in needed. */
export default function StudyPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-8">
      <header className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6 sm:p-10">
        <Link href="/" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t.common.appName}
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t.study.heading}</h1>
        <p lang="bn" className="mt-1 text-xl font-semibold text-muted-foreground">
          {tBn.study.heading}
        </p>
        <p className="mt-4 max-w-2xl text-muted-foreground">{t.study.intro}</p>
        <p lang="bn" className="mt-2 max-w-2xl text-sm text-muted-foreground">
          {tBn.study.intro}
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-sm font-medium">
          <BookOpen aria-hidden="true" className="size-4" />
          {format(t.study.lessons, { n: LESSONS.length })}
        </p>
        <nav aria-label={t.study.allLessons} className="mt-5 flex flex-wrap gap-2">
          {studySkills().map((skill) => (
            <a
              key={skill}
              href={`#${skill}`}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${SKILL_STYLE[skill].badge}`}
            >
              {t.skills[skill].name}
            </a>
          ))}
        </nav>
      </header>

      {studySkills().map((skill) => {
        const lessons = lessonsFor(skill);
        return (
          <section key={skill} id={skill} aria-labelledby={`${skill}-heading`} className="flex scroll-mt-6 flex-col gap-4">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={`size-3 rounded-full ${SKILL_STYLE[skill].dot}`} />
              <h2 id={`${skill}-heading`} className="text-xl font-semibold">
                {t.skills[skill].name}
              </h2>
              <span className="text-sm text-muted-foreground">{format(t.study.lessons, { n: lessons.length })}</span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {lessons.map((lesson, i) => (
                <li key={lesson.slug}>
                  <Link
                    href={`/study/${lesson.slug}`}
                    className={`group flex h-full flex-col gap-2 rounded-2xl border bg-gradient-to-b ${SKILL_STYLE[skill].band} to-transparent p-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${SKILL_STYLE[skill].ring}`}
                  >
                    <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${SKILL_STYLE[skill].badge}`}>{i + 1}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock aria-hidden="true" className="size-3.5" />
                        {format(t.study.minutes, { n: lesson.minutes })}
                      </span>
                    </span>
                    <span className="font-semibold group-hover:underline">{lesson.title.en}</span>
                    {lesson.title.bn !== lesson.title.en && (
                      <span lang="bn" className="-mt-1 text-sm text-muted-foreground">
                        {lesson.title.bn}
                      </span>
                    )}
                    <span className="line-clamp-3 text-sm text-muted-foreground">{lesson.summary.en}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
