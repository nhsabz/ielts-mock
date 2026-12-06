import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { toPublicListeningTest } from "@/lib/content/public";
import { listeningTestSchema } from "@/lib/content/schema";
import { clampTime, clampVolume, reviewLimitSeconds } from "@/lib/listening/player";
import { answerKeyFromContent } from "@/lib/scoring/answer-key";
import { scoreAttempt } from "@/lib/scoring/score";

function sample(n: number) {
  const file = path.join(process.cwd(), "content", "samples", "listening", `listening-sample-${n}.json`);
  return listeningTestSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}

describe("player helpers", () => {
  it("keeps skips inside the recording", () => {
    expect(clampTime(-4, 90)).toBe(0);
    expect(clampTime(95, 90)).toBe(90);
    expect(clampTime(40, 90)).toBe(40);
    // Before the length is known, only the start is a limit.
    expect(clampTime(40, Number.NaN)).toBe(40);
  });

  it("keeps the volume between 0 and 1", () => {
    expect(clampVolume(1.4)).toBe(1);
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(Number.NaN)).toBe(0.8);
  });

  it("sets the Exam limit to the end of the final review", () => {
    const startedAt = "2026-12-06T10:00:00.000Z";
    expect(reviewLimitSeconds(undefined, startedAt)).toBeNull();
    expect(reviewLimitSeconds("2026-12-06T10:32:00.000Z", startedAt)).toBe(32 * 60);
    expect(reviewLimitSeconds("not a date", startedAt)).toBeNull();
  });
});

describe("public Listening test", () => {
  it("has audio for every part and no answers or transcripts", () => {
    const test = toPublicListeningTest(sample(1), (p) => `/media/${p}`);
    expect(test.parts).toHaveLength(4);
    expect(test.parts.every((p) => p.audioUrl.startsWith("/media/"))).toBe(true);
    const json = JSON.stringify(test);
    expect(json).not.toContain("transcript");
    expect(json).not.toContain("Hassan");
    expect(json).not.toContain("answers");
  });
});

describe("scoring Listening", () => {
  it("scores the sample end to end, with exact spelling and accepted alternatives", () => {
    const key = answerKeyFromContent(sample(2));
    expect(key.skill).toBe("listening");
    const result = scoreAttempt(key, {
      "1": "600",
      "2": "Balcony",
      "3": "gardn", // misspelt: wrong
      "4": "A",
      "5": "C",
      "6": "the cloakroom", // an accepted alternative
      "7": "B",
      "8": "A",
      "9": "memories",
      "10": "melatonin",
    });
    expect(result.questions.filter((q) => !q.correct).map((q) => q.number)).toEqual([3, 8]);
    expect(result.rawScore).toBe(8);
    expect(result.questions.find((q) => q.number === 3)?.correct).toBe(false);
    expect(result.questions.find((q) => q.number === 6)?.correct).toBe(true);
    expect(result.byPart.map((r) => r.key)).toEqual(["1", "2", "3", "4"]);
    expect(result.band).toBeGreaterThan(0);
  });
});
