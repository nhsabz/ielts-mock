"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { rateCard } from "@/app/vocabulary/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { RATINGS, type Rating } from "@/lib/vocab/sm2";
import type { VocabCard } from "@/lib/vocab/types";

type Props = { t: Dictionary["vocab"]; cards: VocabCard[] };

const RATING_STYLES: Record<Rating, string> = {
  again: "border-destructive/50 hover:bg-destructive/10",
  hard: "border-amber-500/50 hover:bg-amber-500/10",
  good: "border-emerald-600/50 hover:bg-emerald-600/10",
  easy: "border-sky-600/50 hover:bg-sky-600/10",
};

/**
 * One review session. Cards rated "Again" go to the back of the queue and
 * come round again; the schedule itself is worked out on the server.
 */
export function Flashcards({ t, cards }: Props) {
  const [queue, setQueue] = useState(cards);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const card = queue[0];
  const total = reviewed + queue.length;

  const rate = useCallback(
    (rating: Rating) => {
      if (!card || !revealed || pending) return;
      startTransition(async () => {
        const result = await rateCard({ cardId: card.id, rating }).catch(() => ({ ok: false }));
        if (!result.ok) {
          setError(true);
          return;
        }
        setError(false);
        setReviewed((n) => n + 1);
        setRevealed(false);
        setQueue(([first, ...rest]) => (rating === "again" && first ? [...rest, first] : rest));
      });
    },
    [card, revealed, pending],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        setRevealed(true);
        return;
      }
      const index = ["1", "2", "3", "4"].indexOf(e.key);
      const rating = RATINGS[index];
      if (revealed && rating) {
        e.preventDefault();
        rate(rating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, rate]);

  if (!card) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border p-8 text-center" role="status">
        <CheckCircle2 aria-hidden="true" className="size-10 text-emerald-600" />
        <p className="text-lg font-semibold" data-testid="session-done">
          {reviewed > 0 ? format(t.sessionDone, { n: reviewed }) : t.nothingToReview}
        </p>
        <Link href="/vocabulary" className={buttonVariants()}>
          {t.back}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium" id="card-progress">
          {format(t.progressLabel, { n: reviewed + 1, total })}
        </p>
        <div
          role="progressbar"
          aria-labelledby="card-progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={reviewed}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(reviewed / Math.max(1, total)) * 100}%` }} />
        </div>
      </div>

      <section
        aria-live="polite"
        aria-label={t.cardLabel}
        className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl border bg-gradient-to-br from-primary/10 to-transparent p-6 text-center"
        data-testid="flashcard"
      >
        <p className="break-words text-3xl font-bold" data-testid="flashcard-word">
          {card.word}
        </p>
        {card.partOfSpeech && <p className="text-sm italic text-muted-foreground">{card.partOfSpeech}</p>}
        {revealed && (
          <div className="flex w-full flex-col gap-3 border-t pt-4" data-testid="flashcard-answer">
            <p>{card.meaningEn}</p>
            <p lang="bn" className="text-lg">
              {card.meaningBn}
            </p>
            {card.example && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">{t.example}:</span> <em>{card.example}</em>
              </p>
            )}
          </div>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t.rateFailed}
        </p>
      )}

      {revealed ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={t.rateLabel}>
          {RATINGS.map((rating, i) => (
            <Button
              key={rating}
              type="button"
              variant="outline"
              size="lg"
              className={`h-auto flex-col py-3 ${RATING_STYLES[rating]}`}
              disabled={pending}
              onClick={() => rate(rating)}
              aria-keyshortcuts={String(i + 1)}
            >
              <span className="font-semibold">{t.ratings[rating]}</span>
              <span className="text-xs text-muted-foreground">{t.ratingHints[rating]}</span>
            </Button>
          ))}
        </div>
      ) : (
        <Button type="button" size="lg" onClick={() => setRevealed(true)} aria-keyshortcuts="Space">
          {t.showAnswer}
        </Button>
      )}
      <p className="hidden text-xs text-muted-foreground sm:block">{t.keyHint}</p>
    </div>
  );
}
