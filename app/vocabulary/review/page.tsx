import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Flashcards } from "@/components/vocab/flashcards";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { homeDate } from "@/lib/reports/summary";
import { loadSession, parseScope } from "@/lib/vocab/load";

export const metadata: Metadata = { title: "Flashcards" };

export default function ReviewPage({ searchParams }: PageProps<"/vocabulary/review">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Review searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Review({ searchParams }: Pick<PageProps<"/vocabulary/review">, "searchParams">) {
  const { user, t } = await requireUser();
  const v = t.vocab;
  const { deck } = await searchParams;
  const scope = parseScope(deck);
  const session = await loadSession(user, scope, homeDate(await serverNow()));
  if (!session) notFound();
  const heading = scope.kind === "mine" ? v.myWordsTitle : (session.title ?? v.reviewDue);

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/vocabulary" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {v.back}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">
          {v.reviewTitle}: {heading}
        </h1>
      </header>
      <Flashcards t={v} cards={session.cards} />
    </>
  );
}
