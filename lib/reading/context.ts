export type ContextPiece = { kind: "text"; text: string } | { kind: "gap"; number: number };

export type ContextLine =
  | { kind: "line"; pieces: ContextPiece[] }
  | { kind: "row"; cells: ContextPiece[][] };

function pieces(text: string): ContextPiece[] {
  const result: ContextPiece[] = [];
  const pattern = /\[(\d{1,2})\]/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) result.push({ kind: "text", text: text.slice(last, index) });
    result.push({ kind: "gap", number: Number(match[1]) });
    last = index + match[0].length;
  }
  if (last < text.length) result.push({ kind: "text", text: text.slice(last) });
  return result;
}

/**
 * Parses summary / note / form / table / flow-chart text. Gaps are written as
 * [14]; lines containing "|" are table rows.
 */
export function parseContext(context: string): ContextLine[] {
  return context
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) =>
      line.includes("|")
        ? { kind: "row", cells: line.split("|").map((cell) => pieces(cell.trim())) }
        : { kind: "line", pieces: pieces(line) },
    );
}

/** Question numbers that appear as gaps in the context. */
export function gapNumbers(context: string): number[] {
  return [...context.matchAll(/\[(\d{1,2})\]/g)].map((m) => Number(m[1]));
}
