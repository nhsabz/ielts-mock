export type Range = [start: number, end: number];

/** Sorts and merges overlapping or touching ranges; drops empty ones. */
export function mergeRanges(ranges: Range[]): Range[] {
  const sorted = ranges.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  const merged: Range[] = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

export type Segment = { text: string; start: number; marked: boolean };

/** Splits text into plain and highlighted pieces. Ranges past the end are clipped. */
export function splitSegments(text: string, ranges: Range[]): Segment[] {
  const segments: Segment[] = [];
  let position = 0;
  for (const [rawStart, rawEnd] of mergeRanges(ranges)) {
    const start = Math.min(rawStart, text.length);
    const end = Math.min(rawEnd, text.length);
    if (start > position) segments.push({ text: text.slice(position, start), start: position, marked: false });
    if (end > start) segments.push({ text: text.slice(start, end), start, marked: true });
    position = Math.max(position, end);
  }
  if (position < text.length) segments.push({ text: text.slice(position), start: position, marked: false });
  return segments;
}

/** A single word suitable for a dictionary lookup, or null. */
export function lookupWordFrom(selection: string): string | null {
  const word = selection.trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
  return /^\p{L}[\p{L}'-]{0,39}$/u.test(word) ? word.toLowerCase() : null;
}

/** Passage paragraphs are separated by a blank line. */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
