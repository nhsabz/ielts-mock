import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/attempts/types";
import {
  bestBand,
  filterAttempts,
  latestBands,
  overallEstimate,
  parseReportFilters,
  practiceMinutes,
  startOfHomeWeek,
  testsThisWeek,
  weakQuestionTypes,
} from "@/lib/reports/summary";

// Wednesday 10 June 2026, 12:00 in Dhaka (06:00 UTC).
const NOW = Date.parse("2026-06-10T06:00:00Z");
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let counter = 0;
function attempt(overrides: Partial<Attempt> & { ago?: number }): Attempt {
  const { ago = 0, ...rest } = overrides;
  counter += 1;
  const at = new Date(NOW - ago).toISOString();
  return {
    id: `a${counter}`,
    userId: "u",
    skill: "reading",
    testId: "t",
    mode: "practice",
    timed: true,
    durationMin: 60,
    startedAt: at,
    submittedAt: at,
    answers: {},
    state: {},
    rawScore: null,
    totalQuestions: null,
    band: null,
    timeSpentSec: 600,
    result: null,
    ...rest,
  };
}

describe("latest bands and overall estimate", () => {
  it("takes the most recent band per skill and skips ungraded attempts", () => {
    const attempts = [
      attempt({ skill: "reading", band: 6, ago: 3 * DAY }),
      attempt({ skill: "reading", band: 7, ago: 1 * DAY }),
      attempt({ skill: "writing", band: null, ago: 0 }),
      attempt({ skill: "writing", band: 5.5, ago: 2 * DAY }),
      attempt({ skill: "listening", band: 8, submittedAt: null }),
    ];
    const latest = latestBands(attempts);
    expect(latest.reading?.band).toBe(7);
    expect(latest.writing?.band).toBe(5.5);
    expect(latest.listening).toBeUndefined();
    // (7 + 5.5) / 2 = 6.25 → 6.5
    expect(overallEstimate(latest)).toEqual({ band: 6.5, skills: 2 });
    expect(overallEstimate({})).toBeNull();
  });

  it("rounds a four-skill average the official way", () => {
    const latest = latestBands([
      attempt({ skill: "reading", band: 6.5 }),
      attempt({ skill: "listening", band: 6.5 }),
      attempt({ skill: "writing", band: 5 }),
      attempt({ skill: "speaking", band: 7 }),
    ]);
    // 25 / 4 = 6.25 → 6.5
    expect(overallEstimate(latest)).toEqual({ band: 6.5, skills: 4 });
  });
});

describe("practice minutes", () => {
  it("sums the last 7 days by Bangladesh date, today last", () => {
    const attempts = [
      attempt({ timeSpentSec: 1800, ago: 1 * HOUR }),
      attempt({ timeSpentSec: 600, ago: 2 * HOUR }),
      attempt({ timeSpentSec: 3600, ago: 6 * DAY }),
      attempt({ timeSpentSec: 9999, ago: 8 * DAY }),
      attempt({ timeSpentSec: 600, submittedAt: null }),
    ];
    const { total, byDay } = practiceMinutes(attempts, NOW);
    expect(byDay).toHaveLength(7);
    expect(byDay[6]).toEqual({ date: "2026-06-10", minutes: 40 });
    expect(byDay[0]).toEqual({ date: "2026-06-04", minutes: 60 });
    expect(total).toBe(100);
  });

  it("puts an attempt just after midnight in Dhaka on the new day", () => {
    // 18:30 UTC on 9 June is 00:30 on 10 June in Dhaka.
    const late = attempt({ submittedAt: "2026-06-09T18:30:00Z", timeSpentSec: 300 });
    expect(practiceMinutes([late], NOW).byDay[6]).toEqual({ date: "2026-06-10", minutes: 5 });
  });
});

describe("weak question types", () => {
  const byType = (rows: [string, number, number][]) => ({
    byPart: [],
    byType: rows.map(([key, correct, total]) => ({ key, correct, total })),
    questions: [],
  });

  it("adds up Reading/Listening results from the last 90 days, weakest first", () => {
    const attempts = [
      attempt({ result: byType([["tfng", 2, 5], ["matching_headings", 1, 4], ["short_answer", 4, 4]]), ago: 10 * DAY }),
      attempt({ result: byType([["tfng", 1, 5]]), ago: 20 * DAY }),
      attempt({ result: byType([["mcq_single", 0, 2]]), ago: 1 * DAY }),
      attempt({ result: byType([["summary_completion", 0, 6]]), ago: 100 * DAY }),
      attempt({ skill: "listening", result: byType([["form_completion", 4, 10]]), ago: 5 * DAY }),
    ];
    expect(weakQuestionTypes(attempts, NOW).map((w) => [w.skill, w.type, w.correct, w.total])).toEqual([
      ["reading", "matching_headings", 1, 4],
      ["reading", "tfng", 3, 10],
      ["listening", "form_completion", 4, 10],
    ]);
  });
});

describe("reports", () => {
  it("counts tests since Monday in Dhaka time and finds the best band", () => {
    expect(new Date(startOfHomeWeek(NOW)).toISOString()).toBe("2026-06-07T18:00:00.000Z");
    const attempts = [
      attempt({ band: 6, ago: 1 * DAY }),
      attempt({ band: 7.5, ago: 2 * DAY }),
      attempt({ band: 8, ago: 3 * DAY }),
      attempt({ band: null, ago: 0 }),
    ];
    expect(testsThisWeek(attempts, NOW)).toBe(3);
    expect(bestBand(attempts)).toBe(8);
    expect(bestBand([])).toBeNull();
  });

  it("filters by skill and period and ignores unknown filter values", () => {
    const attempts = [
      attempt({ skill: "reading", ago: 2 * DAY }),
      attempt({ skill: "writing", ago: 10 * DAY }),
      attempt({ skill: "reading", ago: 40 * DAY }),
    ];
    expect(filterAttempts(attempts, { skill: "reading", period: "all" }, NOW)).toHaveLength(2);
    expect(filterAttempts(attempts, { skill: "all", period: "30" }, NOW)).toHaveLength(2);
    expect(filterAttempts(attempts, { skill: "reading", period: "7" }, NOW)).toHaveLength(1);
    expect(parseReportFilters({ skill: "maths", period: "365" })).toEqual({ skill: "all", period: "all" });
    expect(parseReportFilters({ skill: "writing", period: "90" })).toEqual({ skill: "writing", period: "90" });
  });
});
