import type { ChatMessage } from "../providers";

/** Marks a word-meaning request, so the offline test provider knows what to answer. */
export const WORD_MEANING_MARKER = "[[IELTS-WORD-MEANING]]";
export const WORD_START = "<<<WORD";
export const WORD_END = "WORD>>>";

const SYSTEM = `${WORD_MEANING_MARKER}
You write short dictionary entries for IELTS students in Bangladesh.

Rules:
- Give the meaning the word has in the sentence, if a sentence is given; otherwise its most common meaning.
- "meaningEn": a clear, simple English definition, at most 25 words. Don't use the word itself in it.
- "meaningBn": the meaning in Bangla script, natural and short. Keep English technical terms in English.
- "example": one new natural example sentence at IELTS level (not the sentence you were given).
- "partOfSpeech": noun, verb, adjective, adverb, phrase, etc.
- If the text is not a real English word or phrase, reply {"word": null}.

Reply with JSON only, no markdown:
{ "word": "the word in its dictionary form", "partOfSpeech": "...", "meaningEn": "...", "meaningBn": "...", "example": "..." }`;

export function wordMeaningMessages(word: string, context: string | null): ChatMessage[] {
  const lines = [`${WORD_START}${word}${WORD_END}`];
  if (context) lines.push(`Sentence: ${context}`);
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: lines.join("\n") },
  ];
}
