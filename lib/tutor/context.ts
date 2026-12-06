import type { Attempt } from "@/lib/attempts/types";
import type { StoredPlan } from "@/lib/plan/schema";
import type { Profile } from "@/lib/profile/schema";
import { homeDate, latestBands, overallEstimate, submittedOnly, weakQuestionTypes } from "@/lib/reports/summary";
import { SKILLS } from "@/lib/skills";

/** What the tutor is told about the student. Built fresh for every message. */
export type TutorContextInput = {
  profile: Profile;
  attempts: Attempt[];
  plan: { plan: StoredPlan; startDate: string } | null;
  todaysTasks: { title: string; done: boolean }[];
  now: number;
};

const RECENT_RESULTS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function profileLines(profile: Profile, today: string): string[] {
  const exam = profile.examDate ? `${profile.examDate} (${Math.max(0, daysBetween(today, profile.examDate))} days away)` : "not set";
  return [
    `Name: ${profile.displayName ?? "not given"}`,
    `Test type: ${profile.testType === "academic" ? "Academic" : "General Training"}`,
    `Target band: ${profile.targetBand}`,
    `Exam date: ${exam}`,
    `Today: ${today}`,
  ];
}

function resultLines(attempts: Attempt[], now: number): string[] {
  const latest = latestBands(attempts);
  const overall = overallEstimate(latest);
  const bands = SKILLS.map((skill) => `${skill} ${latest[skill]?.band ?? "no result yet"}`).join(", ");
  const recent = submittedOnly(attempts)
    .slice(0, RECENT_RESULTS)
    .map((a) => {
      const score = a.rawScore !== null && a.totalQuestions ? `, ${a.rawScore}/${a.totalQuestions} correct` : "";
      const band = a.band === null ? "band pending" : `band ${a.band}`;
      return `- ${homeDate(Date.parse(a.submittedAt))}: ${a.skill} ${a.mode}, ${band}${score}`;
    });
  const weak = weakQuestionTypes(attempts, now).map(
    (w) => `- ${w.skill} "${w.type}": ${w.correct}/${w.total} correct`,
  );
  return [
    `Latest band per skill: ${bands}`,
    `Overall estimate: ${overall ? `${overall.band} (from ${overall.skills} of 4 skills)` : "not enough results yet"}`,
    "Recent results (newest first):",
    ...(recent.length > 0 ? recent : ["- none yet"]),
    "Weak question types (last 90 days):",
    ...(weak.length > 0 ? weak : ["- none found yet"]),
  ];
}

function planLines(input: TutorContextInput, today: string): string[] {
  if (!input.plan) return ["Study plan: none yet. The student can make one on the Study plan page."];
  const { plan, startDate } = input.plan;
  const weekNo = Math.floor(Math.max(0, daysBetween(startDate, today)) / 7) + 1;
  const week = plan.weeks.find((w) => w.week === weekNo) ?? plan.weeks.at(-1);
  const tasks = input.todaysTasks.map((t) => `- ${t.title}${t.done ? " (done)" : ""}`);
  return [
    `Study plan summary: ${plan.summary}`,
    week ? `This week (week ${week.week}) focus: ${week.focus}. Goals: ${week.goals.join("; ")}` : "This week: no weekly goals",
    "Today's tasks:",
    ...(tasks.length > 0 ? tasks : ["- none today"]),
  ];
}

/** A plain-text summary of the student for the tutor's system prompt. */
export function buildTutorContext(input: TutorContextInput): string {
  const today = homeDate(input.now);
  return [
    ...profileLines(input.profile, today),
    "",
    ...resultLines(input.attempts, input.now),
    "",
    ...planLines(input, today),
  ].join("\n");
}
