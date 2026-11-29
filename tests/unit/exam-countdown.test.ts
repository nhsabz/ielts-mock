import { describe, expect, it } from "vitest";
import { daysUntilExam, todayIsoDate } from "@/lib/dates/exam-countdown";

describe("daysUntilExam", () => {
  it("counts whole days ahead", () => {
    expect(daysUntilExam("2026-12-10", "2026-11-30")).toBe(10);
  });

  it("crosses month and year boundaries", () => {
    expect(daysUntilExam("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysUntilExam("2028-03-01", "2028-02-28")).toBe(2);
  });

  it("is 0 on exam day and negative afterwards", () => {
    expect(daysUntilExam("2026-11-30", "2026-11-30")).toBe(0);
    expect(daysUntilExam("2026-11-25", "2026-11-30")).toBe(-5);
  });
});

describe("todayIsoDate", () => {
  it("uses the UTC calendar date", () => {
    expect(todayIsoDate(new Date("2026-11-30T23:30:00Z"))).toBe("2026-11-30");
    expect(todayIsoDate(new Date("2026-11-30T19:00:00-06:00"))).toBe("2026-12-01");
  });
});
