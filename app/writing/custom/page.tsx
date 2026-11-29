import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CustomQuestionForm } from "@/components/writing/custom-question-form";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = { title: "Custom Writing question" };

export default function CustomQuestionPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <CustomQuestion />
      </Suspense>
    </main>
  );
}

async function CustomQuestion() {
  const { t } = await requireUser();
  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/writing" className="text-sm text-muted-foreground underline underline-offset-4">
          {t.skills.writing.name}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{t.writing.customHeading}</h1>
        <p className="text-muted-foreground">{t.writing.customIntro}</p>
      </header>
      <CustomQuestionForm tw={t.writing} />
    </>
  );
}
