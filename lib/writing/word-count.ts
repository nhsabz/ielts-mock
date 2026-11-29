/**
 * Counts words the way IELTS examiners roughly do: anything between spaces
 * that contains a letter or digit is one word. "well-known", "10%" and
 * "don't" are one word each; lone punctuation such as "-" is not a word.
 */
export function countWords(text: string): number {
  let count = 0;
  for (const token of text.split(/\s+/)) {
    if (/[\p{L}\p{N}]/u.test(token)) count += 1;
  }
  return count;
}

/** Progress towards the minimum, 0-100. */
export function wordProgress(words: number, minWords: number): number {
  if (minWords <= 0) return 100;
  return Math.min(100, Math.round((words / minWords) * 100));
}
