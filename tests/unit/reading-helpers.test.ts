import { describe, expect, it } from "vitest";
import { formatClock, minutesAndSeconds } from "@/lib/dates/format-duration";
import { gapNumbers, parseContext } from "@/lib/reading/context";
import { lookupWordFrom, mergeRanges, splitSegments } from "@/lib/reading/highlights";
import { progressByTest } from "@/lib/attempts/status";
import type { Attempt } from "@/lib/attempts/types";

describe("highlights", () => {
  it("merges overlapping and touching ranges", () => {
    expect(mergeRanges([[5, 8], [0, 2], [2, 4], [7, 10], [12, 12]])).toEqual([
      [0, 4],
      [5, 10],
    ]);
  });

  it("splits text into marked and plain segments", () => {
    expect(splitSegments("Honey is stored above.", [[0, 5], [16, 30]])).toEqual([
      { text: "Honey", start: 0, marked: true },
      { text: " is stored ", start: 5, marked: false },
      { text: "above.", start: 16, marked: true },
    ]);
    expect(splitSegments("abc", [])).toEqual([{ text: "abc", start: 0, marked: false }]);
  });

  it("only looks up single words", () => {
    expect(lookupWordFrom(" Hyacinth, ")).toBe("hyacinth");
    expect(lookupWordFrom("labour-intensive")).toBe("labour-intensive");
    expect(lookupWordFrom("two words")).toBeNull();
    expect(lookupWordFrom("1990")).toBeNull();
  });
});

describe("parseContext", () => {
  it("finds gaps in lines", () => {
    expect(parseContext("Surname: [1]\nDay: [2] evenings")).toEqual([
      { kind: "line", pieces: [{ kind: "text", text: "Surname: " }, { kind: "gap", number: 1 }] },
      {
        kind: "line",
        pieces: [
          { kind: "text", text: "Day: " },
          { kind: "gap", number: 2 },
          { kind: "text", text: " evenings" },
        ],
      },
    ]);
  });

  it("treats lines with | as table rows", () => {
    const [header, row] = parseContext("Address | Rent\nPark Road | £[1]");
    expect(header).toEqual({ kind: "row", cells: [[{ kind: "text", text: "Address" }], [{ kind: "text", text: "Rent" }]] });
    expect(row).toEqual({
      kind: "row",
      cells: [[{ kind: "text", text: "Park Road" }], [{ kind: "text", text: "£" }, { kind: "gap", number: 1 }]],
    });
  });

  it("lists gap numbers", () => {
    expect(gapNumbers("a [11] b [12] → [13]")).toEqual([11, 12, 13]);
  });
});

describe("clock formatting", () => {
  it("formats seconds as a clock", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(125)).toBe("02:05");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(-5)).toBe("00:00");
  });

  it("splits minutes and seconds", () => {
    expect(minutesAndSeconds(754)).toEqual({ m: 12, s: 34 });
  });
});

describe("progressByTest", () => {
  const base: Attempt = {
    id: "a",
    userId: "u",
    skill: "reading",
    testId: "t1",
    mode: "practice",
    timed: false,
    durationMin: 60,
    startedAt: "2026-12-01T00:00:00Z",
    submittedAt: null,
    answers: {},
    state: {},
    rawScore: null,
    totalQuestions: null,
    band: null,
    timeSpentSec: null,
    result: null,
  };

  it("works out status, best band and the open attempt", () => {
    const progress = progressByTest([
      { ...base, id: "open" },
      { ...base, id: "done1", submittedAt: "x", band: 6 },
      { ...base, id: "done2", submittedAt: "x", band: 7.5 },
      { ...base, id: "other", testId: "t2" },
    ]);
    expect(progress.get("t1")).toEqual({ status: "completed", bestBand: 7.5, openAttemptId: "open" });
    expect(progress.get("t2")).toEqual({ status: "in_progress", bestBand: null, openAttemptId: "other" });
  });
});
