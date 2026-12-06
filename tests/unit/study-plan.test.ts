import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/attempts/types";
import type { TestSummary } from "@/lib/content/public";
import type { StudyTask } from "@/lib/db/study-plan";
import { providerFor } from "@/lib/grading/config";
import { mockGradingReply } from "@/lib/grading/mock-provider";
import { STUDY_PLAN_MARKER, studyPlanMessages } from "@/lib/grading/prompts/study-plan";
import { addDays, buildCatalog, buildPlanInputs, minutesPerDay, planWeeks, tasksFromReply } from "@/lib/plan/build";
import { generatePlan, parsePlanReply } from "@/lib/plan/generate";
import type { PlanInputs, StudyPlanReply } from "@/lib/plan/schema";
import { taskHref, testsFinishedSince, todaysTasks, toTaskView, tasksByDay } from "@/lib/plan/tasks";
import { LESSONS } from "@/lib/study";

const summary = (id: string, skill: TestSummary["skill"], type: TestSummary["type"] = "academic"): TestSummary => ({
  id,
  skill,
  title: `Test ${id}`,
  type,
  difficulty: "medium",
  durationMin: 30,
  source: "test",
});

function inputs(over: Partial<PlanInputs> = {}): PlanInputs {
  const made = buildPlanInputs({
    profile: { language: "en", testType: "academic", targetBand: 7, examDate: "2027-01-31" },
    today: "2026-12-06",
    bands: { reading: { low: 5, mid: 6, high: 7 }, writing: null },
    weakAreas: ["reading: about band 6, 1 below target"],
    catalog: {
      tests: [
        { id: "r-1", skill: "reading", title: "Reading 1", difficulty: "easy", minutes: 60 },
        { id: "l-1", skill: "listening", title: "Listening 1", difficulty: "easy", minutes: 30 },
      ],
      lessons: [{ slug: "tfng", skill: "reading", title: "True/False/Not Given" }],
    },
  });
  return { ...made, ...over };
}

function reply(days: StudyPlanReply["days"]): StudyPlanReply {
  return {
    summary: "Plan",
    summaryBn: "প্ল্যান",
    weeks: [{ week: 1, focus: "Reading", focusBn: "Reading", goals: ["Do 2 tests"], goalsBn: ["২টি test"] }],
    days,
  };
}

const task = (over: Partial<StudyPlanReply["days"][number]["tasks"][number]> = {}) => ({
  title: "Do it",
  titleBn: "করুন",
  skill: "reading" as const,
  kind: "test" as const,
  ref: "r-1",
  minutes: 30,
  ...over,
});

describe("plan length and pace", () => {
  it("covers the weeks to the exam, at most 12, or 4 without a date", () => {
    expect(planWeeks("2026-12-20", "2026-12-06")).toBe(2);
    expect(planWeeks("2027-12-06", "2026-12-06")).toBe(12);
    expect(planWeeks("2026-12-06", "2026-12-06")).toBe(1);
    expect(planWeeks(undefined, "2026-12-06")).toBe(4);
  });

  it("asks for more time each day close to the exam", () => {
    expect(minutesPerDay("2026-12-15", "2026-12-06")).toBe(90);
    expect(minutesPerDay("2027-01-10", "2026-12-06")).toBe(60);
    expect(minutesPerDay("2027-06-01", "2026-12-06")).toBe(45);
    expect(minutesPerDay(undefined, "2026-12-06")).toBe(45);
  });

  it("records the inputs, with null for skills that have no band", () => {
    const made = inputs();
    expect(made.weeks).toBe(8);
    expect(made.bands).toEqual({ reading: { low: 5, mid: 6, high: 7 }, listening: null, writing: null, speaking: null });
    expect(made.startDate).toBe("2026-12-06");
  });
});

describe("buildCatalog", () => {
  it("offers tests of the student's type (Listening and Speaking are shared), untried first", () => {
    const tests = [
      summary("r-tried", "reading"),
      summary("r-new", "reading"),
      summary("r-general", "reading", "general"),
      summary("l-general", "listening", "general"),
      summary("w-general", "writing", "general"),
    ];
    const catalog = buildCatalog(tests, LESSONS, "academic", new Set(["r-tried"]));
    expect(catalog.tests.map((t) => t.id)).toEqual(["r-new", "r-tried", "l-general"]);
    expect(catalog.lessons).toHaveLength(LESSONS.length);
  });

  it("keeps at most 12 tests per skill", () => {
    const many = Array.from({ length: 20 }, (_, i) => summary(`r-${i}`, "reading"));
    expect(buildCatalog(many, [], "academic", new Set()).tests).toHaveLength(12);
  });
});

describe("tasksFromReply", () => {
  it("dates tasks from the start day and only links tests and lessons that exist", () => {
    const tasks = tasksFromReply(
      reply([
        { day: 2, tasks: [task({ kind: "lesson", ref: "tfng", skill: "reading" })] },
        {
          day: 1,
          tasks: [
            task(),
            task({ ref: "made-up-id" }),
            task({ ref: "l-1", skill: "reading" }),
            task({ kind: "lesson", ref: "no-such-lesson" }),
          ],
        },
      ]),
      inputs(),
    );
    expect(tasks.map((t) => [t.dueDate, t.position, t.kind, t.testId ?? t.lessonId, t.skill])).toEqual([
      ["2026-12-06", 0, "test", "r-1", "reading"],
      ["2026-12-06", 1, "activity", null, "reading"],
      // The catalog says l-1 is Listening, whatever the model wrote.
      ["2026-12-06", 2, "test", "l-1", "listening"],
      ["2026-12-06", 3, "activity", null, "reading"],
      ["2026-12-07", 0, "lesson", "tfng", "reading"],
    ]);
  });

  it("merges repeated days and keeps at most 4 tasks a day", () => {
    const tasks = tasksFromReply(reply([{ day: 3, tasks: [task(), task(), task()] }, { day: 3, tasks: [task(), task()] }]), inputs());
    expect(tasks).toHaveLength(4);
    expect(new Set(tasks.map((t) => t.dueDate))).toEqual(new Set([addDays("2026-12-06", 2)]));
  });
});

describe("parsePlanReply", () => {
  it("accepts JSON, even inside a code fence", () => {
    const text = "```json\n" + JSON.stringify(reply([{ day: 1, tasks: [task()] }])) + "\n```";
    const parsed = parsePlanReply(text, inputs());
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.tasks).toHaveLength(1);
      expect(parsed.value.plan.weeks).toHaveLength(1);
    }
  });

  it("rejects bad JSON and the wrong shape", () => {
    expect(parsePlanReply("not json", inputs())).toEqual({ ok: false, error: "reply is not valid JSON" });
    const wrong = parsePlanReply(JSON.stringify({ summary: "x" }), inputs());
    expect(wrong.ok).toBe(false);
  });

  it("drops weeks beyond the plan's length", () => {
    const long = reply([{ day: 1, tasks: [task()] }]);
    long.weeks = [1, 2, 3].map((week) => ({ ...long.weeks[0], week }));
    const parsed = parsePlanReply(JSON.stringify(long), inputs({ weeks: 2 }));
    expect(parsed.ok && parsed.value.plan.weeks.map((w) => w.week)).toEqual([1, 2]);
  });
});

describe("prompt and providers", () => {
  it("lists the catalog for the model and marks the request", () => {
    const text = studyPlanMessages(inputs())
      .map((m) => (typeof m.content === "string" ? m.content : ""))
      .join("\n");
    expect(text).toContain(STUDY_PLAN_MARKER);
    expect(text).toContain("test:r-1 | reading | Reading 1");
    expect(text).toContain("lesson:tfng | reading");
    expect(text).toContain("Target band: 7");
  });

  it("the offline test provider writes a valid plan that links catalog tests", () => {
    const parsed = parsePlanReply(mockGradingReply(studyPlanMessages(inputs())), inputs());
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.tasks).toHaveLength(28);
      expect(parsed.value.tasks[0]).toMatchObject({ kind: "test", testId: "r-1", dueDate: "2026-12-06" });
      expect(parsed.value.tasks[1]).toMatchObject({ kind: "lesson", lessonId: "tfng" });
    }
  });

  it("falls back to the next provider on 429 and records who wrote the plan", async () => {
    const chain = [providerFor("gemini", "k1", {}), providerFor("zai", "k2", {})];
    const body = JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply([{ day: 1, tasks: [task()] }])) } }] });
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
      calls.push(url);
      return url.includes("googleapis") ? new Response("busy", { status: 429 }) : new Response(body, { status: 200 });
    };
    const result = await generatePlan(inputs(), chain, { fetchImpl });
    expect(calls).toHaveLength(2);
    expect(result.ok && result.provider).toBe("zai");
    expect(result.attempts[0]?.kind).toBe("rate_limit");
  });
});

describe("daily tasks", () => {
  const stored = (over: Partial<StudyTask>): StudyTask => ({
    id: "t",
    planId: "p",
    dueDate: "2026-12-06",
    position: 0,
    title: "Task",
    titleBn: "কাজ",
    skill: "reading",
    kind: "activity",
    testId: null,
    lessonId: null,
    minutes: 30,
    doneAt: null,
    ...over,
  });

  it("links tests to their start page, lessons to the lesson and the rest to the skill", () => {
    expect(taskHref({ kind: "test", skill: "reading", testId: "r-1", lessonId: null })).toBe("/reading/r-1/start");
    expect(taskHref({ kind: "lesson", skill: "reading", testId: null, lessonId: "tfng" })).toBe("/study/tfng");
    expect(taskHref({ kind: "activity", skill: "speaking", testId: null, lessonId: null })).toBe("/speaking");
    expect(taskHref({ kind: "activity", skill: "vocabulary", testId: null, lessonId: null })).toBe("/study");
  });

  it("counts a test task as done once that test is finished after the plan was made", () => {
    const attempts = [
      { testId: "r-1", submittedAt: "2026-12-06T09:00:00.000Z" },
      { testId: "r-2", submittedAt: "2026-12-01T09:00:00.000Z" },
    ] as Attempt[];
    const finished = testsFinishedSince(attempts, "2026-12-05T00:00:00.000Z");
    expect([...finished]).toEqual(["r-1"]);
    expect(toTaskView(stored({ kind: "test", testId: "r-1" }), finished).done).toBe(true);
    expect(toTaskView(stored({ kind: "test", testId: "r-2" }), finished).done).toBe(false);
    expect(toTaskView(stored({ doneAt: "2026-12-06T10:00:00.000Z" }), finished).done).toBe(true);
  });

  it("shows today's tasks and undone ones from the last week", () => {
    const views = [
      stored({ id: "old", dueDate: "2026-11-20" }),
      stored({ id: "late", dueDate: "2026-12-04" }),
      stored({ id: "done", dueDate: "2026-12-05", doneAt: "x" }),
      stored({ id: "today", dueDate: "2026-12-06" }),
      stored({ id: "later", dueDate: "2026-12-07" }),
    ].map((t) => toTaskView(t, new Set()));
    const view = todaysTasks(views, "2026-12-06");
    expect(view.today.map((t) => t.id)).toEqual(["today"]);
    expect(view.overdue.map((t) => t.id)).toEqual(["late"]);
    expect(tasksByDay(views).map((d) => d.date)).toEqual(["2026-11-20", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
  });
});
