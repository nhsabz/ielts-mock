/**
 * A selection the student can save: one to three words of letters,
 * apostrophes or hyphens, lower-cased. Anything else (numbers, whole
 * sentences) is rejected.
 */
export function savableWord(selection: string): string | null {
  const text = selection
    .trim()
    .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  if (text.length === 0 || text.length > 60) return null;
  return /^\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*){0,2}$/u.test(text) ? text : null;
}

/** The sentence around a selection, sent to the AI so it picks the right meaning. */
export function contextSentence(text: string, word: string): string | null {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const found = sentences.find((s) => s.toLowerCase().includes(word.toLowerCase()));
  return found ? found.trim().slice(0, 300) : null;
}
