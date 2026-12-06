import { countWords } from "@/lib/writing/word-count";
import type { ChatMessage } from "./providers";
import { SPEAKING_MARKER } from "./prompts/speaking";
import { ESSAY_END, ESSAY_START } from "./prompts/writing";

function allText(messages: ChatMessage[]): string {
  return messages
    .map((m) => (typeof m.content === "string" ? m.content : m.content.map((p) => (p.type === "text" ? p.text : "")).join("\n")))
    .join("\n");
}

function essayFrom(messages: ChatMessage[]): string {
  const text = allText(messages);
  const start = text.lastIndexOf(ESSAY_START);
  const end = text.lastIndexOf(ESSAY_END);
  return start >= 0 && end > start ? text.slice(start + ESSAY_START.length, end).trim() : "";
}

/** Deterministic Speaking grade: 6.0 with audio, pronunciation "not assessed" from transcripts. */
function mockSpeakingReply(messages: ChatMessage[]): string {
  const ids = [...new Set([...allText(messages).matchAll(/\[(p[123]-\d{1,2})\] Part/g)].map((m) => m[1] ?? ""))];
  const heard = messages.some((m) => Array.isArray(m.content) && m.content.some((p) => p.type === "input_audio"));
  const transcripts = ids.map((id) => ({ id, text: `Test-mode transcript for answer ${id}, I goes there every day.` }));
  const criterion = (band: number, comment: string) => ({ evidence: ["I goes there every day"], band, comment });
  return JSON.stringify({
    transcripts,
    criteria: {
      fluencyCoherence: criterion(6, "Test-mode comment on fluency."),
      lexicalResource: criterion(6, "Test-mode comment on vocabulary."),
      grammaticalRange: criterion(5.5, "Test-mode comment on grammar."),
      pronunciation: heard ? criterion(6.5, "Test-mode comment on pronunciation.") : null,
    },
    overallBand: 6,
    errors: ids.slice(0, 1).map((answerId) => ({
      answerId,
      quote: "I goes",
      correction: "I go",
      reason: "Test-mode error.",
      criterion: "grammaticalRange",
    })),
    betterPhrasings: [{ original: "every day", better: "on a daily basis", why: "Test-mode phrasing." }],
    topFixes: [1, 2, 3].map((n) => ({
      title: `Test fix ${n}`,
      explanation: `Test-mode explanation ${n}.`,
      explanationBn: `পরীক্ষামূলক ব্যাখ্যা ${n}।`,
    })),
    summary: `Test-mode grade for ${ids.length} answers.`,
  });
}

/**
 * A fake provider for e2e tests (mock auth only): a valid, deterministic reply
 * so the whole grading flow runs without network access or API keys.
 */
export function mockGradingReply(messages: ChatMessage[]): string {
  if (allText(messages).includes(SPEAKING_MARKER)) return mockSpeakingReply(messages);
  const essay = essayFrom(messages);
  const words = countWords(essay);
  const band = words >= 250 ? 6.5 : words >= 150 ? 6 : words >= 50 ? 5 : 4;
  const firstWords = essay.split(/\s+/).filter(Boolean).slice(0, 3).join(" ") || "(empty)";
  const criterion = (b: number, comment: string) => ({ evidence: [firstWords], band: b, comment });
  return JSON.stringify({
    criteria: {
      taskResponse: criterion(band, "Test-mode comment on the task."),
      coherenceCohesion: criterion(band, "Test-mode comment on organisation."),
      lexicalResource: criterion(band - 0.5, "Test-mode comment on vocabulary."),
      grammaticalRange: criterion(band, "Test-mode comment on grammar."),
    },
    overallBand: band,
    errors: essay ? [{ quote: firstWords, correction: `${firstWords} (corrected)`, reason: "Test-mode error.", criterion: "grammaticalRange" }] : [],
    topFixes: [1, 2, 3].map((n) => ({
      title: `Test fix ${n}`,
      explanation: `Test-mode explanation ${n}.`,
      explanationBn: `পরীক্ষামূলক ব্যাখ্যা ${n}।`,
    })),
    summary: `Test-mode grade for an essay of ${words} words.`,
  });
}
