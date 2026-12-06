"use client";

import { HighlighterIcon, BookOpenIcon, EraserIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SaveWordButton } from "@/components/vocab/save-word-button";
import { lookupWord, type WordMeaning } from "@/app/attempts/lookup";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { lookupWordFrom, splitParagraphs, splitSegments, type Range } from "@/lib/reading/highlights";

type Props = {
  t: Dictionary["test"];
  vocabT: Dictionary["vocab"];
  /** The test id, kept with saved words. */
  source: string;
  passage: { title: string; text: string };
  passageIndex: number;
  highlights: Record<string, Range[]>;
  onHighlight: (ranges: { key: string; range: Range }[]) => void;
  onClearHighlights: () => void;
  practice: boolean;
};

type PendingSelection = { ranges: { key: string; range: Range }[]; text: string };

/** Character offset of (node, offset) inside element's text. */
function offsetWithin(element: Element, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** The passage with highlighting and (Practice only) word meanings. */
export function PassageView({ t, vocabT, source, passage, passageIndex, highlights, onHighlight, onClearHighlights, practice }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const pending = useRef<PendingSelection | null>(null);
  const [selectionText, setSelectionText] = useState("");
  const [meaning, setMeaning] = useState<{ word: string; result: WordMeaning | null; loading: boolean } | null>(null);
  const paragraphs = splitParagraphs(passage.text);

  useEffect(() => {
    const onSelectionChange = () => {
      const root = container.current;
      const selection = document.getSelection();
      if (!root || !selection || selection.rangeCount === 0 || selection.isCollapsed) {
        pending.current = null;
        setSelectionText("");
        return;
      }
      const range = selection.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) return;
      const ranges: PendingSelection["ranges"] = [];
      for (const p of root.querySelectorAll<HTMLElement>("[data-hkey]")) {
        if (!range.intersectsNode(p)) continue;
        const length = p.textContent?.length ?? 0;
        const start = p.contains(range.startContainer) ? offsetWithin(p, range.startContainer, range.startOffset) : 0;
        const end = p.contains(range.endContainer) ? offsetWithin(p, range.endContainer, range.endOffset) : length;
        if (end > start) ranges.push({ key: p.dataset.hkey ?? "", range: [start, end] });
      }
      const text = selection.toString();
      pending.current = ranges.length > 0 ? { ranges, text } : null;
      setSelectionText(ranges.length > 0 ? text : "");
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  const highlightSelection = () => {
    if (!pending.current) return;
    onHighlight(pending.current.ranges);
    document.getSelection()?.removeAllRanges();
  };

  const word = lookupWordFrom(selectionText);
  const showMeaning = async () => {
    if (!word) return;
    setMeaning({ word, result: null, loading: true });
    const result = await lookupWord(word).catch(() => null);
    setMeaning({ word, result, loading: false });
  };

  // Keeps the text selection when a toolbar button is pressed with the mouse.
  const keepSelection = (e: React.MouseEvent) => e.preventDefault();

  return (
    <article className="flex flex-col gap-4">
      <div role="toolbar" aria-label={t.tools} className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onMouseDown={keepSelection} onClick={highlightSelection} disabled={!selectionText}>
          <HighlighterIcon aria-hidden />
          {t.highlight}
        </Button>
        {practice && (
          <Button type="button" size="sm" variant="outline" onMouseDown={keepSelection} onClick={showMeaning} disabled={!word}>
            <BookOpenIcon aria-hidden />
            {t.meaning}
          </Button>
        )}
        {practice && <SaveWordButton t={vocabT} selection={selectionText} source={source} />}
        <Button type="button" size="sm" variant="ghost" onClick={onClearHighlights}>
          <EraserIcon aria-hidden />
          {t.clearHighlights}
        </Button>
        <span className="text-xs text-muted-foreground">{t.selectHint}</span>
      </div>

      {meaning && (
        <aside aria-live="polite" className="rounded-lg border bg-muted/40 p-3 text-sm">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="font-semibold">{meaning.result?.word ?? meaning.word}</p>
            <Button type="button" size="sm" variant="ghost" onClick={() => setMeaning(null)}>
              {t.close}
            </Button>
          </div>
          {meaning.loading ? (
            <p>{t.lookupLoading}</p>
          ) : meaning.result ? (
            <>
              {meaning.result.phonetic && (
                <p className="text-muted-foreground">
                  {t.phonetic}: {meaning.result.phonetic}
                </p>
              )}
              <ul className="list-disc space-y-1 pl-5">
                {meaning.result.meanings.map((m, i) => (
                  <li key={i}>
                    <em>{m.partOfSpeech}</em> {m.definition}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>{format(t.lookupNotFound, { word: meaning.word })}</p>
          )}
        </aside>
      )}

      <div ref={container} className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{passage.title}</h2>
        {paragraphs.map((paragraph, i) => {
          const key = `${passageIndex}:${i}`;
          return (
            <p key={key} data-hkey={key} className="leading-relaxed">
              {splitSegments(paragraph, highlights[key] ?? []).map((segment) =>
                segment.marked ? (
                  <mark key={segment.start} className="rounded-sm bg-yellow-200 text-inherit dark:bg-yellow-700/70">
                    {segment.text}
                  </mark>
                ) : (
                  <span key={segment.start}>{segment.text}</span>
                ),
              )}
            </p>
          );
        })}
      </div>
    </article>
  );
}
