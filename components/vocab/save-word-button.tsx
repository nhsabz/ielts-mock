"use client";

import { BookmarkPlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { saveWord, type SaveWordResult } from "@/app/vocabulary/actions";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { contextSentence, savableWord } from "@/lib/vocab/words";

type Props = {
  t: Dictionary["vocab"];
  /** The selected text. */
  selection: string;
  /** Where the word came from, e.g. "reading-sample-1". */
  source: string;
};

/** The sentence around the current selection, so the AI picks the meaning used here. */
function selectionContext(word: string): string | null {
  const node = document.getSelection()?.anchorNode;
  const block = (node instanceof Element ? node : node?.parentElement)?.closest("p, li, div");
  return block?.textContent ? contextSentence(block.textContent, word) : null;
}

/** "Save word" for selected text: adds it to My words with an English and Bangla meaning. */
export function SaveWordButton({ t, selection, source }: Props) {
  const [result, setResult] = useState<{ word: string; value: SaveWordResult } | null>(null);
  const [pending, startTransition] = useTransition();
  const word = savableWord(selection);

  const save = () => {
    if (!word) return;
    const context = selectionContext(word);
    startTransition(async () => {
      const value = await saveWord({ word, context, source }).catch((): SaveWordResult => ({ ok: false, error: "failed" }));
      setResult({ word, value });
    });
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onMouseDown={(e) => e.preventDefault()}
        onClick={save}
        disabled={!word || pending}
      >
        <BookmarkPlusIcon aria-hidden />
        {pending ? t.saving : t.saveWord}
      </Button>
      {result && (
        <div aria-live="polite" className="basis-full rounded-lg border bg-muted/40 p-3 text-sm" data-testid="saved-word">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="font-semibold">{result.value.ok ? result.value.card.word : result.word}</p>
            <Button type="button" size="sm" variant="ghost" onClick={() => setResult(null)}>
              {t.close}
            </Button>
          </div>
          {result.value.ok ? (
            <>
              <p className="font-medium text-emerald-700 dark:text-emerald-400">{t.saved}</p>
              <p>{result.value.card.meaningEn}</p>
              <p lang="bn">{result.value.card.meaningBn}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.aiNote}</p>
            </>
          ) : (
            <p role="alert">{format(t.saveErrors[result.value.error], { n: result.value.limit ?? 0 })}</p>
          )}
        </div>
      )}
    </>
  );
}
