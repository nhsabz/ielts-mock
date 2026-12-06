import { describe, expect, it } from "vitest";
import { demoEssay, demoGrade, demoResult } from "@/lib/demo/writing-demo";
import { annotateEssay, highlightedCount } from "@/lib/grading/annotate";
import { taskBand } from "@/lib/grading/bands";
import { CRITERIA, writingGradeSchema } from "@/lib/grading/schema";

describe("writing demo", () => {
  it("is a valid grade in the exact shape the AI grader must return", () => {
    expect(writingGradeSchema.safeParse(demoGrade).success).toBe(true);
  });

  it("marks every error where it appears in the essay", () => {
    const segments = annotateEssay(demoEssay, demoGrade.errors.map((e) => e.quote));
    expect(highlightedCount(segments)).toBe(demoGrade.errors.length);
    for (const error of demoGrade.errors) expect(demoEssay).toContain(error.quote);
  });

  it("quotes only text that is in the essay as evidence", () => {
    for (const c of CRITERIA) {
      for (const quote of demoGrade.criteria[c].evidence) expect(demoEssay).toContain(quote);
    }
  });

  it("shows the app's band (criteria averaged and rounded), matching the stated overall band", () => {
    expect(demoResult.band).toBe(taskBand(demoGrade));
    expect(demoResult.band).toBe(demoGrade.overallBand);
    expect(demoResult.bands).toEqual({ taskResponse: 6, coherenceCohesion: 6, lexicalResource: 5.5, grammaticalRange: 5 });
  });
});
