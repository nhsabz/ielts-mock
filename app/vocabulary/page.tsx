import { BookA, Layers } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { getProgress, listDeckCardIds, listDecks, listOwnWords } from "@/lib/db/vocab";
import { format } from "@/lib/i18n";
import { homeDate } from "@/lib/reports/summary";
import { deckStats, dueCount } from "@/lib/vocab/queue";
import { removeWord } from "./actions";

export const metadata: Metadata = { title: "Vocabulary" };

export default function VocabularyPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Vocabulary />
      </Suspense>
    </main>
  );
}

async function Vocabulary() {
  const { user, profile, t } = await requireUser();
  const v = t.vocab;
  const bn = profile.language === "bn";
  const [decks, cardIds, progress, ownWords, now] = await Promise.all([
    listDecks(),
    listDeckCardIds(),
    getProgress(user),
    listOwnWords(user),
    serverNow(),
  ]);
  const today = homeDate(now);
  const due = dueCount(progress, today);
  const ownStats = deckStats(ownWords.map((c) => c.id), progress, today);

  return (
    <>
      <header className="flex flex-col gap-3 rounded-3xl border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6">
        <Link href="/dashboard" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t.common.backToDashboard}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <BookA aria-hidden="true" className="size-6 text-primary" />
          {v.title}
        </h1>
        <p className="text-muted-foreground">{v.intro}</p>
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-semibold" data-testid="due-count">
            {format(due === 1 ? v.dueTodayOne : v.dueToday, { n: due })}
          </p>
          {due > 0 && (
            <Link href="/vocabulary/review" className={buttonVariants()}>
              {v.reviewDue}
            </Link>
          )}
        </div>
        {due === 0 && <p className="text-sm text-muted-foreground">{v.noneDue}</p>}
      </header>

      <section aria-labelledby="decks-heading" className="flex flex-col gap-3">
        <h2 id="decks-heading" className="text-lg font-semibold">
          {v.decksTitle}
        </h2>
        {decks.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{v.noDecks}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {decks.map((deck) => {
              const stats = deckStats(cardIds.get(deck.id) ?? [], progress, today);
              const title = bn ? deck.titleBn : deck.title;
              return (
                <li key={deck.id} className="flex flex-col gap-3 rounded-2xl border p-4" data-testid={`deck-${deck.id}`}>
                  <div className="flex items-start gap-3">
                    <Layers aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="font-semibold">{title}</p>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="secondary">{v.topics[deck.topic]}</Badge>
                        <Badge variant="outline">{deck.level}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {format(v.deckStats, { started: stats.started, total: deck.cardCount, due: stats.due })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/vocabulary/review?deck=${deck.id}`} className={buttonVariants({ size: "sm" })} aria-label={`${v.study}: ${title}`}>
                      {v.study}
                    </Link>
                    <Link href={`/vocabulary/${deck.id}`} className={buttonVariants({ size: "sm", variant: "outline" })} aria-label={`${v.seeWords}: ${title}`}>
                      {v.seeWords}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="mine-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="mine-heading" className="text-lg font-semibold">
            {v.myWordsTitle}
          </h2>
          {ownWords.length > 0 && (
            <Link href="/vocabulary/review?deck=mine" className={buttonVariants({ size: "sm" })}>
              {v.reviewMine}
            </Link>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{v.myWordsHint}</p>
        {ownWords.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{v.myWordsEmpty}</p>
        ) : (
          <>
            <p className="text-sm">{format(v.deckStats, { started: ownStats.started, total: ownStats.total, due: ownStats.due })}</p>
            <ul className="flex flex-col gap-2" data-testid="my-words">
              {ownWords.map((card) => (
                <li key={card.id} className="flex items-start gap-3 rounded-xl border p-3 text-sm">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="break-words font-semibold">
                      {card.word}
                      {card.partOfSpeech && <span className="ml-2 font-normal italic text-muted-foreground">{card.partOfSpeech}</span>}
                    </p>
                    <p>{card.meaningEn}</p>
                    <p lang="bn">{card.meaningBn}</p>
                  </div>
                  <form action={removeWord}>
                    <input type="hidden" name="cardId" value={card.id} />
                    <Button type="submit" size="sm" variant="ghost" aria-label={format(v.removeLabel, { word: card.word })}>
                      {v.remove}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{v.aiNote}</p>
          </>
        )}
      </section>
    </>
  );
}
