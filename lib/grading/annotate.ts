export type EssaySegment = { text: string; errorIndex?: number };

/**
 * Splits an essay into plain text and the parts quoted by the grader's errors,
 * so they can be highlighted. Quotes the model didn't copy exactly are matched
 * case-insensitively; quotes that aren't found or overlap an earlier one are skipped.
 */
export function annotateEssay(essay: string, quotes: string[]): EssaySegment[] {
  const lower = essay.toLowerCase();
  const spans: { start: number; end: number; errorIndex: number }[] = [];
  quotes.forEach((raw, errorIndex) => {
    const quote = raw.trim();
    if (quote.length < 2) return;
    const free = (start: number) => spans.every((s) => start + quote.length <= s.start || start >= s.end);
    for (const haystack of [essay, lower]) {
      const needle = haystack === essay ? quote : quote.toLowerCase();
      let start = haystack.indexOf(needle);
      while (start >= 0 && !free(start)) start = haystack.indexOf(needle, start + 1);
      if (start >= 0) {
        spans.push({ start, end: start + quote.length, errorIndex });
        return;
      }
    }
  });
  spans.sort((a, b) => a.start - b.start);

  const segments: EssaySegment[] = [];
  let at = 0;
  for (const span of spans) {
    if (span.start > at) segments.push({ text: essay.slice(at, span.start) });
    segments.push({ text: essay.slice(span.start, span.end), errorIndex: span.errorIndex });
    at = span.end;
  }
  if (at < essay.length) segments.push({ text: essay.slice(at) });
  return segments;
}

/** How many errors were found in the essay text, i.e. can be highlighted. */
export function highlightedCount(segments: EssaySegment[]): number {
  return segments.filter((s) => s.errorIndex !== undefined).length;
}
