import { describe, expect, it } from "vitest";
import { TYPING_PASSAGES, typingText } from "@/lib/typing/passages";
import { charStates, speedLevel, typingStats, writingTypingMinutes } from "@/lib/typing/score";

describe("typing score", () => {
  it("marks each character as correct, wrong or not typed yet", () => {
    expect(charStates("cat", "cx")).toEqual(["correct", "wrong", "pending"]);
    expect(charStates("ab", "")).toEqual(["pending", "pending"]);
  });

  it("counts only correct characters for speed, 5 characters to a word", () => {
    // 50 correct characters in 1 minute = 10 WPM; 2 wrong out of 52 typed.
    const target = "a".repeat(60);
    const typed = "a".repeat(50) + "bb";
    expect(typingStats(target, typed, 60_000)).toEqual({ wpm: 10, accuracy: 96.2, correct: 50, errors: 2 });
  });

  it("has no speed or accuracy before typing, and ignores characters past the end", () => {
    expect(typingStats("abc", "", 0)).toEqual({ wpm: 0, accuracy: null, correct: 0, errors: 0 });
    expect(typingStats("ab", "abzzz", 30_000)).toMatchObject({ correct: 2, errors: 0, accuracy: 100 });
  });

  it("says how long the 400 words of both Writing tasks take to type", () => {
    expect(writingTypingMinutes(40)).toBe(10);
    expect(writingTypingMinutes(30)).toBe(14);
    expect(writingTypingMinutes(0)).toBeNull();
  });

  it("rates the speed against the Writing test", () => {
    expect(speedLevel(18)).toBe("slow");
    expect(speedLevel(25)).toBe("enough");
    expect(speedLevel(39)).toBe("enough");
    expect(speedLevel(40)).toBe("fast");
  });
});

describe("typing passages", () => {
  it("uses only characters on a normal keyboard", () => {
    for (const passage of TYPING_PASSAGES) expect(passage).toMatch(/^[A-Za-z0-9 .,'\-]+$/);
  });

  it("joins every passage once, starting from the chosen one", () => {
    const text = typingText(2);
    expect(text.startsWith(TYPING_PASSAGES[2] as string)).toBe(true);
    for (const passage of TYPING_PASSAGES) expect(text).toContain(passage);
    expect(typingText(TYPING_PASSAGES.length + 2)).toBe(text);
    expect(typingText(-1).startsWith(TYPING_PASSAGES.at(-1) as string)).toBe(true);
  });
});
