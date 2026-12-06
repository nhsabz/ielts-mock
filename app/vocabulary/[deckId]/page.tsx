import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { getDeck } from "@/lib/db/vocab";
import { format } from "@/lib/i18n";

export const metadata: Metadata = { title: "Vocabulary deck" };

export default function DeckPage({ params }: PageProps<"/vocabulary/[deckId]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Deck params={params} />
      </Suspense>
    </main>
  );
}

async function Deck({ params }: Pick<PageProps<"/vocabulary/[deckId]">, "params">) {
  const { profile, t } = await requireUser();
  const v = t.vocab;
  const { deckId } = await params;
  const found = await getDeck(deckId);
  if (!found) notFound();
  const { deck, cards } = found;
  const title = profile.language === "bn" ? deck.titleBn : deck.title;

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/vocabulary" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {v.back}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{v.topics[deck.topic]}</Badge>
          <Badge variant="outline">{deck.level}</Badge>
          <span className="text-sm text-muted-foreground">{format(v.deckWords, { n: cards.length })}</span>
        </div>
        <Link href={`/vocabulary/review?deck=${deck.id}`} className={`${buttonVariants()} self-start`}>
          {v.study}
        </Link>
      </header>
      <ul className="flex flex-col gap-2">
        {cards.map((card) => (
          <li key={card.id} className="flex flex-col gap-1 rounded-xl border p-3 text-sm">
            <p className="break-words font-semibold">
              {card.word}
              {card.partOfSpeech && <span className="ml-2 font-normal italic text-muted-foreground">{card.partOfSpeech}</span>}
            </p>
            <p>{card.meaningEn}</p>
            <p lang="bn">{card.meaningBn}</p>
            {card.example && <p className="text-muted-foreground">{card.example}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
