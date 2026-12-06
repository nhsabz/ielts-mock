import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readingTestSchema } from "@/lib/content/schema";
import { answerKeyFromContent } from "@/lib/scoring/answer-key";
import { rawScoreToBand } from "@/lib/scoring/bands";
import { exceedsWordLimit, isChoiceCorrect, isTextAnswerCorrect, normalizeAnswer } from "@/lib/scoring/check-answer";
import { scoreAttempt } from "@/lib/scoring/score";
import type { AnswerKey, AnswerKeyGroup } from "@/lib/scoring/types";

function keyWith(groups: Omit<AnswerKeyGroup, "part">[], total = 40): AnswerKey {
  return {
    testId: "t",
    skill: "reading",
    testType: "academic",
    totalQuestions: total,
    groups: groups.map((g) => ({ ...g, part: 1 })),
  };
}

describe("normalizeAnswer", () => {
  it("ignores case, spacing, curly quotes and surrounding punctuation", () => {
    expect(normalizeAnswer("  The   Compost. ")).toBe("the compost");
    expect(normalizeAnswer("“farmers’ markets”")).toBe("farmers' markets");
    expect(normalizeAnswer("long–term")).toBe("long-term");
  });
});

describe("word limits", () => {
  it("counts words and lets one number through with AND/OR A NUMBER", () => {
    expect(exceedsWordLimit("flight muscles", { maxWords: 2, allowNumber: false })).toBe(false);
    expect(exceedsWordLimit("their flight muscles", { maxWords: 2, allowNumber: false })).toBe(true);
    expect(exceedsWordLimit("35 degrees", { maxWords: 1, allowNumber: true })).toBe(false);
    expect(exceedsWordLimit("35 hot degrees", { maxWords: 1, allowNumber: true })).toBe(true);
    expect(exceedsWordLimit("£95", { maxWords: 1, allowNumber: true })).toBe(false);
  });
});

describe("text answers", () => {
  it("accepts any listed alternative, case-insensitively", () => {
    expect(isTextAnswerCorrect("Fertilizer", ["fertiliser", "fertilizer"])).toBe(true);
    expect(isTextAnswerCorrect("fertilisers", ["fertiliser"])).toBe(false);
    expect(isTextAnswerCorrect("", ["x"])).toBe(false);
  });

  it("marks an answer wrong when it breaks the word limit, even if it contains the answer", () => {
    expect(isTextAnswerCorrect("the first floor", ["first floor"], { maxWords: 2, allowNumber: true })).toBe(false);
  });
});

describe("choice answers", () => {
  it("matches option keys", () => {
    expect(isChoiceCorrect("NOT GIVEN", ["NOT GIVEN"])).toBe(true);
    expect(isChoiceCorrect("iv", ["iv"])).toBe(true);
    expect(isChoiceCorrect("B", ["C"])).toBe(false);
    expect(isChoiceCorrect("", ["C"])).toBe(false);
  });
});

describe("scoreAttempt", () => {
  it("scores every question type mode and builds the breakdowns", () => {
    const key = keyWith(
      [
        { type: "tfng", mode: "choice", questions: [{ number: 1, answers: ["TRUE"] }, { number: 2, answers: ["NOT GIVEN"] }] },
        { type: "sentence_completion", mode: "text", wordLimit: { maxWords: 2, allowNumber: false }, questions: [{ number: 3, answers: ["compost"] }] },
        { type: "mcq_multiple", mode: "multi_choice", choose: 2, questions: [{ number: 4, answers: ["A", "C"] }, { number: 5, answers: ["A", "C"] }] },
      ],
      5,
    );

    const result = scoreAttempt(key, { "1": "TRUE", "2": "FALSE", "3": "Compost", "4": ["C", "B"] });

    expect(result.questions.map((q) => [q.number, q.correct])).toEqual([
      [1, true],
      [2, false],
      [3, true],
      [4, true],
      [5, false],
    ]);
    expect(result.rawScore).toBe(3);
    expect(result.byType).toEqual([
      { key: "tfng", correct: 1, total: 2 },
      { key: "sentence_completion", correct: 1, total: 1 },
      { key: "mcq_multiple", correct: 1, total: 2 },
    ]);
    expect(result.byPart).toEqual([{ key: "1", correct: 3, total: 5 }]);
    expect(result.questions[3].userAnswer).toEqual(["C", "B"]);
  });

  it("only counts as many letters as the group allows in MCQ multiple", () => {
    const key = keyWith([
      { type: "mcq_multiple", mode: "multi_choice", choose: 2, questions: [{ number: 1, answers: ["A", "C"] }, { number: 2, answers: ["A", "C"] }] },
    ]);
    expect(scoreAttempt(key, { "1": ["B", "D", "A", "C"] }).rawScore).toBe(0);
    expect(scoreAttempt(key, { "1": ["A", "A", "C"] }).rawScore).toBe(2);
  });

  it("treats missing answers as wrong", () => {
    const key = keyWith([{ type: "short_answer", mode: "text", questions: [{ number: 1, answers: ["x"] }] }]);
    const result = scoreAttempt(key, {});
    expect(result.rawScore).toBe(0);
    expect(result.questions[0].userAnswer).toBeNull();
  });

  it("scores the Reading sample end to end with the right answers", () => {
    const file = path.join(process.cwd(), "content/samples/reading/reading-sample-2.json");
    const test = readingTestSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    const key = answerKeyFromContent(test);
    const answers: Record<string, string | string[]> = {};
    for (const g of key.groups) {
      if (g.mode === "multi_choice") answers[String(g.questions[0].number)] = g.questions[0].answers;
      else for (const q of g.questions) answers[String(q.number)] = q.answers[0];
    }
    const result = scoreAttempt(key, answers);
    expect(result.rawScore).toBe(17);
    expect(result.band).toBe(9);
    expect(result.byPart.map((p) => p.key)).toEqual(["1", "2", "3"]);
  });
});

describe("rawScoreToBand", () => {
  it.each([
    [40, 9],
    [30, 7],
    [23, 6],
    [15, 5],
    [0, 0],
  ])("Academic Reading %i/40 -> %d", (raw, band) => {
    expect(rawScoreToBand("reading", "academic", raw, 40)).toBe(band);
  });

  it.each([
    [40, 9],
    [34, 7],
    [30, 6],
    [23, 5],
  ])("General Reading %i/40 -> %d", (raw, band) => {
    expect(rawScoreToBand("reading", "general", raw, 40)).toBe(band);
  });

  it.each([
    [39, 9],
    [30, 7],
    [26, 6.5],
    [18, 5.5],
  ])("Listening %i/40 -> %d", (raw, band) => {
    expect(rawScoreToBand("listening", "academic", raw, 40)).toBe(band);
  });

  it("scales shorter tests to 40 first", () => {
    expect(rawScoreToBand("reading", "academic", 10, 20)).toBe(rawScoreToBand("reading", "academic", 20, 40));
    expect(rawScoreToBand("reading", "academic", 5, 0)).toBe(0);
  });

  it("never gives a lower band for a higher score", () => {
    for (const [skill, type] of [["reading", "academic"], ["reading", "general"], ["listening", "academic"]] as const) {
      let previous = -1;
      for (let raw = 0; raw <= 40; raw++) {
        const band = rawScoreToBand(skill, type, raw, 40);
        expect(band).toBeGreaterThanOrEqual(previous);
        expect(Number.isInteger(band * 2)).toBe(true);
        previous = band;
      }
    }
  });
});
