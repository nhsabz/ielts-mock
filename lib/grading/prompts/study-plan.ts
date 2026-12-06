import type { ChatMessage } from "../providers";
import type { PlanInputs } from "@/lib/plan/schema";
import { PLAN_DAYS } from "@/lib/plan/schema";

/** Marks a study-plan request, so the offline test provider knows what to answer. */
export const STUDY_PLAN_MARKER = "[[IELTS-STUDY-PLAN]]";

const SYSTEM = `${STUDY_PLAN_MARKER}
You are an experienced IELTS teacher writing a personal study plan for a student in Bangladesh.

Rules:
- Base the plan on the student's band estimates, weak areas, target band and time to the exam. Spend most time on the weakest skills and areas, but practise every skill each week.
- Weekly goals: one entry per week, "week" numbered from 1. Each has a short focus and 1-3 concrete, measurable goals.
- Daily tasks: one entry per day from day 1 to day ${PLAN_DAYS}, with 1-3 tasks a day that fit in the student's minutes per day. Include one lighter or rest day each week.
- A task is one of:
  - "test": a practice test. Set "ref" to a test id from the TESTS list, exactly as written. Never invent ids.
  - "lesson": a study lesson. Set "ref" to a lesson slug from the LESSONS list, exactly as written.
  - "activity": anything else (vocabulary review, re-writing an essay, timed speaking practice). Set "ref" to null.
- Use "skill" reading, listening, writing, speaking, grammar or vocabulary.
- Titles are short instructions, e.g. "Reading test: focus on True/False/Not Given".
- Write every text in English, and the same text in Bangla in the matching "Bn" field. In Bangla, use Bangla script and keep IELTS terms (band, Task 2, True/False/Not Given) in English.
- Be encouraging and realistic. Don't promise a band.

Reply with JSON only, no markdown, in exactly this shape:
{
  "summary": "2-4 sentences: where the student is and the plan's main idea",
  "summaryBn": "the same in Bangla",
  "weeks": [{ "week": 1, "focus": "...", "focusBn": "...", "goals": ["..."], "goalsBn": ["..."] }],
  "days": [{ "day": 1, "tasks": [{ "title": "...", "titleBn": "...", "skill": "reading", "kind": "test", "ref": "a-test-id", "minutes": 60 }] }]
}`;

function band(range: PlanInputs["bands"][string]): string {
  if (!range) return "unknown";
  return range.low === range.high ? String(range.mid) : `${range.low}-${range.high} (about ${range.mid})`;
}

/** The chat messages for one study plan. */
export function studyPlanMessages(inputs: PlanInputs): ChatMessage[] {
  const lines = [
    `Test type: ${inputs.testType}`,
    `Target band: ${inputs.targetBand}`,
    `Exam date: ${inputs.examDate ?? "not set"}`,
    `Plan starts (day 1): ${inputs.startDate}`,
    `Weeks of goals to write: ${inputs.weeks}`,
    `Minutes per day: about ${inputs.minutesPerDay}`,
    `Preferred explanation language: ${inputs.language === "bn" ? "Bangla" : "English"}`,
    "",
    "Band estimates:",
    ...Object.entries(inputs.bands).map(([skill, range]) => `- ${skill}: ${band(range)}`),
    "",
    "Weak areas (most important first):",
    ...(inputs.weakAreas.length > 0 ? inputs.weakAreas.map((w) => `- ${w}`) : ["- none found yet"]),
    "",
    "TESTS (id | skill | title | difficulty | minutes):",
    ...inputs.catalog.tests.map((t) => `test:${t.id} | ${t.skill} | ${t.title} | ${t.difficulty} | ${t.minutes}`),
    "",
    "LESSONS (slug | skill | title):",
    ...inputs.catalog.lessons.map((l) => `lesson:${l.slug} | ${l.skill} | ${l.title}`),
    "",
    'Use the id or slug without the "test:" or "lesson:" prefix as "ref".',
  ];
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: lines.join("\n") },
  ];
}
