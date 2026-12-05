import { countWords } from "@/lib/writing/word-count";
import type { ChatMessage } from "./providers";
import { ESSAY_END, ESSAY_START } from "./prompts/writing";

function essayFrom(messages: ChatMessage[]): string {
  const text = messages
    .map((m) => (typeof m.content === "string" ? m.content : m.content.map((p) => (p.type === "text" ? p.text : "")).join("\n")))
    .join("\n");
  const start = text.lastIndexOf(ESSAY_START);
  const end = text.lastIndexOf(ESSAY_END);
  return start >= 0 && end > start ? text.slice(start + ESSAY_START.length, end).trim() : "";
}

/**
 * A fake provider for e2e tests (mock auth only): a valid, deterministic reply
 * so the whole grading flow runs without network access or API keys.
 */
export function mockGradingReply(messages: ChatMessage[]): string {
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
