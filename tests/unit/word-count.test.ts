import { describe, expect, it } from "vitest";
import { countWords, wordProgress } from "@/lib/writing/word-count";

describe("countWords", () => {
  it("counts nothing in empty or blank text", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   \n\t ")).toBe(0);
  });

  it("counts words separated by any whitespace", () => {
    expect(countWords("The chart shows\nthree  lines.")).toBe(5);
    expect(countWords("  leading and trailing  ")).toBe(3);
  });

  it("treats hyphenated words, contractions, numbers and percentages as one word", () => {
    expect(countWords("A well-known fact: it doesn't rise above 10% in 2020.")).toBe(10);
  });

  it("ignores lone punctuation", () => {
    expect(countWords("First - then — finally ...")).toBe(3);
  });

  it("counts Bangla words too", () => {
    expect(countWords("আমি বাংলায় লিখি")).toBe(3);
  });
});

describe("wordProgress", () => {
  it("is a capped percentage of the minimum", () => {
    expect(wordProgress(0, 150)).toBe(0);
    expect(wordProgress(75, 150)).toBe(50);
    expect(wordProgress(300, 250)).toBe(100);
  });
});
