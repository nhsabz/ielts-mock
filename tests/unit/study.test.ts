import { describe, expect, it } from "vitest";
import { QUESTION_GROUP_TYPES } from "@/lib/content/schema";
import { LESSONS, getLesson, lessonForQuestionType, lessonsFor, neighbours, studySkills } from "@/lib/study";

const BANGLA = /[ঀ-৿]/;

describe("study lessons", () => {
  it("have unique, URL-safe slugs", () => {
    const slugs = LESSONS.map((l) => l.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("explain everything in both English and Bangla", () => {
    for (const lesson of LESSONS) {
      const texts = [lesson.summary, ...lesson.points, ...(lesson.steps ?? []), ...lesson.mistakes, ...(lesson.phrases ?? []).map((p) => p.meaning)];
      for (const text of texts) {
        expect(text.en.trim(), lesson.slug).not.toBe("");
        expect(text.bn, `${lesson.slug}: ${text.en}`).toMatch(BANGLA);
      }
      expect(lesson.points.length, lesson.slug).toBeGreaterThanOrEqual(2);
      expect(lesson.mistakes.length, lesson.slug).toBeGreaterThanOrEqual(1);
    }
  });

  it("cover every skill and name each handout once", () => {
    expect(studySkills()).toEqual(["reading", "listening", "writing", "speaking"]);
    const handouts = LESSONS.flatMap((l) => l.handouts ?? []);
    expect(new Set(handouts).size).toBe(handouts.length);
    for (const file of handouts) expect(file).toMatch(/^[a-z0-9-]+\.pdf$/);
  });

  it("finds the lesson for a weak Reading question type", () => {
    expect(lessonForQuestionType("reading", "tfng")?.slug).toBe("reading-true-false-not-given");
    expect(lessonForQuestionType("reading", "ynng")?.slug).toBe("reading-true-false-not-given");
    expect(lessonForQuestionType("listening", "form_completion")?.slug).toBe("listening-form-completion");
    // Every Reading question type except labelling has a lesson.
    const missing = QUESTION_GROUP_TYPES.filter((type) => !lessonForQuestionType("reading", type));
    expect(missing).toEqual(["form_completion", "plan_labelling", "map_labelling"]);
  });

  it("links lessons to their neighbours within a skill", () => {
    const reading = lessonsFor("reading");
    expect(neighbours(reading[0]!.slug)).toEqual({ previous: null, next: reading[1] });
    expect(neighbours(reading[reading.length - 1]!.slug).next).toBeNull();
    expect(getLesson("nope")).toBeNull();
  });
});
