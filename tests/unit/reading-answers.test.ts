import { describe, expect, it } from "vitest";
import { answeredQuestions, inputNumberFor, toggleLetter, withAnswer } from "@/lib/reading/answers";
import { splitParagraphs } from "@/lib/reading/highlights";

const groups = [
  { mode: "choice" as const, questions: [{ number: 1, text: "" }, { number: 2, text: "" }] },
  { mode: "text" as const, questions: [{ number: 3, text: "" }] },
  { mode: "multi_choice" as const, questions: [{ number: 4, text: "" }, { number: 5, text: "" }] },
];

describe("answeredQuestions", () => {
  it("counts filled answers and one per chosen letter", () => {
    expect([...answeredQuestions(groups, { "1": "TRUE", "3": "  ", "4": ["A"] })]).toEqual([1, 4]);
    expect([...answeredQuestions(groups, { "2": "B", "3": "honey", "4": ["A", "C"] })].sort()).toEqual([2, 3, 4, 5]);
  });
});

describe("withAnswer", () => {
  it("sets and removes answers without changing the original", () => {
    const original = { "1": "A" };
    expect(withAnswer(original, "2", "B")).toEqual({ "1": "A", "2": "B" });
    expect(withAnswer(original, "1", " ")).toEqual({});
    expect(withAnswer(original, "4", [])).toEqual({ "1": "A" });
    expect(original).toEqual({ "1": "A" });
  });
});

describe("toggleLetter", () => {
  it("adds, removes and stops at the limit", () => {
    expect(toggleLetter([], "C", 2)).toEqual(["C"]);
    expect(toggleLetter(["C"], "A", 2)).toEqual(["A", "C"]);
    expect(toggleLetter(["A", "C"], "B", 2)).toEqual(["A", "C"]);
    expect(toggleLetter(["A", "C"], "A", 2)).toEqual(["C"]);
  });
});

describe("inputNumberFor", () => {
  it("points the second question of a choose-two group at the first", () => {
    expect(inputNumberFor(groups, 5)).toBe(4);
    expect(inputNumberFor(groups, 3)).toBe(3);
  });
});

describe("splitParagraphs", () => {
  it("splits on blank lines", () => {
    expect(splitParagraphs("A one.\n\nB two.\n  \nC three.\n")).toEqual(["A one.", "B two.", "C three."]);
  });
});
