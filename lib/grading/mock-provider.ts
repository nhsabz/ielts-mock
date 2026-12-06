import { countWords } from "@/lib/writing/word-count";
import type { ChatMessage } from "./providers";
import { SPEAKING_MARKER } from "./prompts/speaking";
import { STUDY_PLAN_MARKER } from "./prompts/study-plan";
import { TUTOR_MARKER } from "./prompts/tutor";
import { WORD_END, WORD_MEANING_MARKER, WORD_START } from "./prompts/word-meaning";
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

/** Deterministic study plan: links the first tests and lesson in the catalog, so e2e tests can follow the links. */
function mockStudyPlanReply(messages: ChatMessage[]): string {
  const text = allText(messages);
  const tests = [...text.matchAll(/^test:(\S+) \| (\w+)/gm)].map((m) => ({ id: m[1] ?? "", skill: m[2] ?? "reading" }));
  const lesson = /^lesson:(\S+) \| (\w+)/m.exec(text);
  const days = Array.from({ length: 14 }, (_, i) => {
    const test = tests[i % Math.max(1, tests.length)];
    return {
      day: i + 1,
      tasks: [
        test
          ? { title: `Practice test ${i + 1}`, titleBn: `অনুশীলন test ${i + 1}`, skill: test.skill, kind: "test", ref: test.id, minutes: 30 }
          : { title: `Practice ${i + 1}`, titleBn: `অনুশীলন ${i + 1}`, skill: "reading", kind: "activity", ref: null, minutes: 30 },
        lesson
          ? { title: "Read a lesson", titleBn: "একটি lesson পড়ুন", skill: lesson[2], kind: "lesson", ref: lesson[1], minutes: 15 }
          : { title: "Review new words", titleBn: "নতুন শব্দ দেখুন", skill: "vocabulary", kind: "activity", ref: null, minutes: 15 },
      ],
    };
  });
  return JSON.stringify({
    summary: "Test-mode plan summary.",
    summaryBn: "পরীক্ষামূলক plan-এর সারসংক্ষেপ।",
    weeks: [1, 2].map((week) => ({
      week,
      focus: `Test focus ${week}`,
      focusBn: `পরীক্ষামূলক focus ${week}`,
      goals: [`Test goal ${week}`],
      goalsBn: [`পরীক্ষামূলক লক্ষ্য ${week}`],
    })),
    days,
  });
}

/** Deterministic word meaning; "notaword" tests the "not a real word" reply. */
function mockWordMeaningReply(messages: ChatMessage[]): string {
  const text = allText(messages);
  const start = text.indexOf(WORD_START);
  const end = text.indexOf(WORD_END);
  const word = start >= 0 && end > start ? text.slice(start + WORD_START.length, end) : "";
  if (!word || word.includes("notaword")) return JSON.stringify({ word: null });
  return JSON.stringify({
    word,
    partOfSpeech: "noun",
    meaningEn: `Test-mode meaning of "${word}".`,
    meaningBn: `"${word}" শব্দের পরীক্ষামূলক অর্থ।`,
    example: `This is a test-mode example with ${word}.`,
  });
}

/** Deterministic tutor reply that echoes the mode, language, target band and question, so e2e tests can check them. */
function mockTutorReply(messages: ChatMessage[]): string {
  const system = allText(messages.slice(0, 1));
  const last = messages.at(-1);
  const question = typeof last?.content === "string" ? last.content.replace(/\s+/g, " ").slice(0, 60) : "";
  const mode = /^Mode: ([^.\n]+)/m.exec(system)?.[1] ?? "unknown";
  const target = /^Target band: (\S+)/m.exec(system)?.[1] ?? "unknown";
  const turns = messages.filter((m) => m.role === "user").length;
  if (system.includes("reply in Bangla")) {
    return `পরীক্ষামূলক tutor উত্তর (${mode})। আপনার প্রশ্ন: "${question}"। Target band: ${target}। Messages: ${turns}।`;
  }
  return `Test-mode tutor reply (${mode}). You asked: "${question}". Target band: ${target}. Messages: ${turns}.`;
}

/**
 * A fake provider for e2e tests (mock auth only): a valid, deterministic reply
 * so the whole grading flow runs without network access or API keys.
 */
export function mockGradingReply(messages: ChatMessage[]): string {
  if (allText(messages).includes(TUTOR_MARKER)) return mockTutorReply(messages);
  if (allText(messages).includes(SPEAKING_MARKER)) return mockSpeakingReply(messages);
  if (allText(messages).includes(STUDY_PLAN_MARKER)) return mockStudyPlanReply(messages);
  if (allText(messages).includes(WORD_MEANING_MARKER)) return mockWordMeaningReply(messages);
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
