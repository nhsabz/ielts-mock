export type ByteRange = { start: number; end: number };

/**
 * Parses a single "bytes=start-end" Range header (also "start-" and the
 * suffix form "-length"). Returns null for no header or one we can't serve,
 * and "unsatisfiable" when the range lies outside the file.
 * Browsers need ranges to seek in audio.
 */
export function parseByteRange(header: string | null, size: number): ByteRange | null | "unsatisfiable" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;

  if (match[1] === "") {
    const length = Number(match[2]);
    if (length === 0) return "unsatisfiable";
    return { start: Math.max(0, size - length), end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (start >= size || end < start) return "unsatisfiable";
  return { start, end };
}
