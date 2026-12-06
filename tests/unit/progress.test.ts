import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/attempts/types";
import { DEFAULT_GOALS, goalsSchema, todayProgress } from "@/lib/progress/goals";
import { isMonth, monthGrid, shiftMonth, streaks } from "@/lib/progress/streak";
import { XP_RULES, totalXp, xpByDay, xpForTest, type Activity } from "@/lib/progress/xp";

function attempt(over: Partial<Attempt>): Attempt {
  return {
    id: "a1",
    userId: "u1",
    skill: "reading",
    testId: "reading-sample-1",
    mode: "practice",
    timed: false,
    durationMin: null,
    startedAt: "2026-12-06T03:00:00.000Z",
    submittedAt: "2026-12-06T03:20:00.000Z",
    answers: {},
    state: {},
    rawScore: 10,
    totalQuestions: 15,
    band: 6,
    timeSpentSec: 1200,
    result: null,
    ...over,
  };
}

describe("XP", () => {
  it("gives more XP for Writing and Speaking than for Reading and Listening", () => {
    expect(xpForTest("reading")).toBe(30);
    expect(xpForTest("speaking")).toBe(40);
  });

  it("adds XP per Bangladesh day and caps flashcard XP each day", () => {
    const activities: Activity[] = [
      { kind: "test", skill: "listening", at: "2026-12-05T20:00:00.000Z" }, // 02:00 on 6 Dec in Dhaka
      { kind: "task", at: "2026-12-06T05:00:00.000Z" },
      { kind: "diagnostic", at: "2026-12-04T05:00:00.000Z" },
      ...Array.from({ length: 40 }, (): Activity => ({ kind: "flashcard", at: "2026-12-06T06:00:00.000Z" })),
    ];
    const byDay = xpByDay(activities);
    expect(byDay.get("2026-12-06")).toBe(30 + XP_RULES.studyTask + XP_RULES.flashcardDailyCap);
    expect(byDay.get("2026-12-04")).toBe(50);
    expect(totalXp(byDay)).toBe(140);
  });
});

describe("streaks", () => {
  it("counts days in a row ending today, or yesterday if today has nothing yet", () => {
    const days = new Set(["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05"]);
    expect(streaks(days, "2026-12-05")).toEqual({ current: 2, best: 2 });
    expect(streaks(days, "2026-12-06")).toEqual({ current: 2, best: 2 });
    expect(streaks(days, "2026-12-07")).toEqual({ current: 0, best: 2 });
    expect(streaks(new Set(["2026-11-29", "2026-11-30", "2026-12-01"]), "2026-12-01")).toEqual({ current: 3, best: 3 });
    expect(streaks(new Set(), "2026-12-01")).toEqual({ current: 0, best: 0 });
  });

  it("lays out a month in weeks starting on Monday", () => {
    const grid = monthGrid("2026-12");
    // 1 December 2026 is a Tuesday.
    expect(grid[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(grid.every((week) => week.length === 7)).toBe(true);
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-02")).toBe(true);
  });
});

describe("daily goals", () => {
  it("counts today's minutes, questions and tasks in Bangladesh time", () => {
    const done = todayProgress(
      {
        attempts: [
          attempt({}),
          attempt({ id: "a2", skill: "writing", totalQuestions: null, timeSpentSec: 600 }),
          attempt({ id: "a3", submittedAt: "2026-12-05T10:00:00.000Z" }),
        ],
        taskTimes: ["2026-12-06T04:00:00.000Z", "2026-12-05T04:00:00.000Z"],
        reviewTimes: Array.from({ length: 8 }, () => "2026-12-06T05:00:00.000Z"),
      },
      "2026-12-06",
    );
    // 1200 s + 600 s + 8 cards × 15 s = 1920 s = 32 min; 15 questions + 8 cards.
    expect(done).toEqual({ minutes: 32, questions: 23, tasks: 1 });
  });

  it("checks goal values", () => {
    expect(goalsSchema.parse({ minutes: "45", questions: "0", tasks: "3" })).toEqual({ minutes: 45, questions: 0, tasks: 3 });
    expect(goalsSchema.safeParse({ ...DEFAULT_GOALS, minutes: 2 }).success).toBe(false);
    expect(goalsSchema.safeParse({ ...DEFAULT_GOALS, tasks: 1.5 }).success).toBe(false);
  });
});
