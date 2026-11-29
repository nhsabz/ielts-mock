import type { WordLimit } from "@/lib/content/schema";

/** Lower-case, tidy spacing and quotes, and drop punctuation around the answer. */
export function normalizeAnswer(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s"'.,;:!?()]+|[\s"'.,;:!?()]+$/g, "");
}

const NUMBER = /^[£$€৳]?\d[\d,]*(?:\.\d+)?%?$/;

/**
 * Counts words the way IELTS instructions do. With "AND/OR A NUMBER", one
 * number is allowed on top of the word limit.
 */
export function exceedsWordLimit(answer: string, limit: WordLimit): boolean {
  const tokens = normalizeAnswer(answer).split(" ").filter(Boolean);
  const numbers = tokens.filter((t) => NUMBER.test(t)).length;
  const words = tokens.length - (limit.allowNumber ? Math.min(numbers, 1) : 0);
  return words > limit.maxWords;
}

/** Typed answer: case-insensitive match against any accepted answer, within the word limit. */
export function isTextAnswerCorrect(answer: string, accepted: string[], limit?: WordLimit): boolean {
  const given = normalizeAnswer(answer);
  if (!given) return false;
  if (limit && exceedsWordLimit(answer, limit)) return false;
  return accepted.some((a) => normalizeAnswer(a) === given);
}

/** Choice answer: exact option key (keys like "iv" are compared case-insensitively). */
export function isChoiceCorrect(answer: string, accepted: string[]): boolean {
  const given = answer.trim().toLowerCase();
  return given !== "" && accepted.some((a) => a.trim().toLowerCase() === given);
}
