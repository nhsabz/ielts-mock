import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/attempts/types";
import { diagnosticSetSchema, isDiagnosticJson, type DiagnosticSet } from "@/lib/content/diagnostic-schema";
import { loadContentDir, type ImportFs } from "@/lib/content/import";
import {
  allSubmitted,
  isSubmitted,
  markGrammar,
  nextSection,
  overallRange,
  sectionStatuses,
  skillEstimate,
  skillEstimates,
  weakAreas,
} from "@/lib/diagnostic/estimate";
import type { Skill } from "@/lib/skills";

const SAMPLE = path.join(process.cwd(), "content", "samples", "diagnostic", "diagnostic-sample.json");
const sampleJson = () => JSON.parse(readFileSync(SAMPLE, "utf8")) as Record<string, unknown>;
const sample = (): DiagnosticSet => diagnosticSetSchema.parse(sampleJson());

function attempt(skill: Skill, over: Partial<Attempt> = {}): Attempt {
  return {
    id: `${skill}-1`,
    userId: "u1",
    skill,
    testId: skill === "reading" || skill === "listening" ? `${skill}-sample-1` : null,
    mode: "practice",
    timed: false,
    durationMin: null,
    startedAt: "2026-12-01T10:00:00.000Z",
    submittedAt: "2026-12-01T10:20:00.000Z",
    answers: {},
    state: {},
    rawScore: null,
    totalQuestions: null,
    band: 6,
    timeSpentSec: null,
    result: null,
    ...over,
  };
}

const none: Record<Skill, Attempt | null> = { reading: null, listening: null, writing: null, speaking: null };

describe("diagnostic set content", () => {
  it("the committed sample is valid, original and points at sample tests", () => {
    const set = sample();
    expect(set.source).toBe("original sample");
    expect(set.grammar).toHaveLength(10);
    expect(set.grammar.filter((q) => q.area === "grammar").length).toBeGreaterThan(0);
    expect(set.grammar.filter((q) => q.area === "vocabulary").length).toBeGreaterThan(0);
    expect(set.reading.testId).toBe("reading-sample-1");
    expect(set.listening.testId).toBe("listening-sample-1");
    expect(set.writing.minutes).toBe(10);
  });

  it("rejects an answer that is not one of the options", () => {
    const json = sampleJson();
    (json.grammar as { answer: string }[])[0].answer = "D";
    (json.grammar as { options: unknown[] }[])[0].options = (json.grammar as { options: unknown[] }[])[0].options.slice(0, 3);
    expect(diagnosticSetSchema.safeParse(json).success).toBe(false);
  });

  it("requires grammar questions numbered in order", () => {
    const json = sampleJson();
    (json.grammar as { number: number }[])[1].number = 5;
    const result = diagnosticSetSchema.safeParse(json);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/numbered 1, 2, 3/);
  });

  it("tells diagnostic files apart from tests", () => {
    expect(isDiagnosticJson(sampleJson())).toBe(true);
    expect(isDiagnosticJson({ skill: "reading" })).toBe(false);
    expect(isDiagnosticJson(null)).toBe(false);
  });

  it("the importer loads the sample set and checks its tests exist", async () => {
    const files: Record<string, string> = {
      "/c/diagnostic/set.json": JSON.stringify(sampleJson()),
    };
    const fs: ImportFs = {
      listJsonFiles: async () => Object.keys(files),
      readText: async (f) => files[f] ?? "",
      readBytes: async () => new Uint8Array(),
      exists: async () => true,
    };
    const { diagnostics, problems } = await loadContentDir("/c", fs);
    expect(diagnostics).toHaveLength(1);
    expect(problems[0]?.problems.join()).toMatch(/no reading test with id "reading-sample-1"/);
  });
});

describe("markGrammar", () => {
  it("marks answers on the server and splits the score by area", () => {
    const set = sample();
    const answers = Object.fromEntries(set.grammar.slice(0, 6).map((q) => [String(q.number), q.answer]));
    answers["6"] = set.grammar[5].answer === "A" ? "B" : "A";
    const { score, total, result } = markGrammar(set, answers);
    expect(total).toBe(10);
    expect(score).toBe(5);
    expect(result.byArea.grammar).toEqual({ correct: 5, total: 5 });
    expect(result.byArea.vocabulary).toEqual({ correct: 0, total: 5 });
    expect(result.questions[9]).toEqual({ number: 10, answer: null, correct: false });
  });
});

describe("skillEstimate", () => {
  it("follows the section from not started to graded", () => {
    expect(skillEstimate(null)).toEqual({ status: "todo", range: null });
    expect(skillEstimate(attempt("reading", { submittedAt: null })).status).toBe("in_progress");
    expect(skillEstimate(attempt("writing", { band: null })).status).toBe("grading");
  });

  it("marks a submitted section that was too short to grade as ungraded, and counts it as submitted", () => {
    const estimates = skillEstimates({ ...none, speaking: attempt("speaking", { band: null }) }, new Set(["speaking"]));
    expect(estimates.speaking).toEqual({ status: "ungraded", range: null });
    expect(isSubmitted(estimates.speaking.status)).toBe(true);
    expect(nextSection(sectionStatuses({ grammar: null }, estimates))).toBe("grammar");
  });

  it("gives short Reading/Listening tests a wide range", () => {
    expect(skillEstimate(attempt("reading", { band: 6, totalQuestions: 13 })).range).toEqual({ low: 5, mid: 6, high: 7 });
    expect(skillEstimate(attempt("listening", { band: 6, totalQuestions: 40 })).range).toEqual({ low: 5.5, mid: 6, high: 6.5 });
  });

  it("gives Writing and Speaking ±0.5, within 0-9", () => {
    expect(skillEstimate(attempt("writing", { band: 6.5 })).range).toEqual({ low: 6, mid: 6.5, high: 7 });
    expect(skillEstimate(attempt("speaking", { band: 9 })).range).toEqual({ low: 8.5, mid: 9, high: 9 });
  });
});

describe("sections", () => {
  it("knows the next section and when everything is submitted", () => {
    const partial = sectionStatuses({ grammar: null }, skillEstimates({ ...none, reading: attempt("reading") }));
    expect(nextSection(partial)).toBe("grammar");
    expect(allSubmitted(partial)).toBe(false);

    const grammar = { answers: {}, score: 5, total: 10, result: { byArea: {}, questions: [] } };
    const all = sectionStatuses(
      { grammar },
      skillEstimates({
        reading: attempt("reading"),
        listening: attempt("listening"),
        writing: attempt("writing", { band: null }),
        speaking: attempt("speaking"),
      }),
    );
    expect(all.writing).toBe("grading");
    expect(allSubmitted(all)).toBe(true);
    expect(nextSection(all)).toBeNull();
  });
});

describe("overallRange", () => {
  it("averages all four skills and rounds the official way", () => {
    const estimates = skillEstimates({
      reading: attempt("reading", { band: 6, totalQuestions: 13 }),
      listening: attempt("listening", { band: 6.5, totalQuestions: 13 }),
      writing: attempt("writing", { band: 5.5 }),
      speaking: attempt("speaking", { band: 6 }),
    });
    // mids 6, 6.5, 5.5, 6 -> 6.0; lows 5, 5.5, 5, 5.5 -> 5.25 -> 5.5; highs 7, 7.5, 6, 6.5 -> 6.75 -> 7
    expect(overallRange(estimates)).toEqual({ low: 5.5, mid: 6, high: 7 });
  });

  it("waits until every skill has a band", () => {
    expect(overallRange(skillEstimates({ ...none, reading: attempt("reading") }))).toBeNull();
  });
});

describe("weakAreas", () => {
  it("lists skills below target (biggest gap first), weak grammar areas and weak question types", () => {
    const reading = attempt("reading", {
      band: 5,
      totalQuestions: 13,
      result: {
        questions: [],
        byPart: [],
        byType: [
          { key: "tfng", correct: 1, total: 4 },
          { key: "mcq_single", correct: 3, total: 3 },
          { key: "short_answer", correct: 0, total: 1 },
        ],
      },
    });
    const attempts = { reading, listening: attempt("listening", { band: 6.5 }), writing: attempt("writing", { band: 6 }), speaking: null };
    const areas = weakAreas({
      estimates: skillEstimates(attempts),
      grammar: { byArea: { grammar: { correct: 4, total: 5 }, vocabulary: { correct: 2, total: 5 } }, questions: [] },
      attempts,
      targetBand: 7,
    });
    expect(areas).toEqual([
      { kind: "skill", skill: "reading", band: 5, gap: 2 },
      { kind: "skill", skill: "writing", band: 6, gap: 1 },
      { kind: "skill", skill: "listening", band: 6.5, gap: 0.5 },
      { kind: "grammar", area: "vocabulary", correct: 2, total: 5 },
      { kind: "questionType", skill: "reading", type: "tfng", correct: 1, total: 4 },
    ]);
  });
});
