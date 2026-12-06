import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatTable, resultFileName, summarize } from "@/lib/eval/report";
import { gradeAll, gradeEssay, promptInput, type EssayOutcome, type EvalDeps } from "@/lib/eval/run";
import { evalEssaySchema, type EvalEssay } from "@/lib/eval/schema";
import { mockChain, providerFor, type ProviderConfig } from "@/lib/grading/config";
import { callChat, ProviderError } from "@/lib/grading/providers";

const SAMPLES = path.join(process.cwd(), "eval", "samples");
const sampleFiles = () => readdirSync(SAMPLES).filter((f) => f.endsWith(".json"));
const readSample = (file: string) => JSON.parse(readFileSync(path.join(SAMPLES, file), "utf8")) as unknown;

const essay: EvalEssay = evalEssaySchema.parse(readSample("sample-task2-weaker.json"));
const gemini = providerFor("gemini", "test-key", {});

/** A grade reply in the shape the app expects, with these four criterion bands. */
function gradeReply(bands: [number, number, number, number]): string {
  const criterion = (band: number) => ({ evidence: ["Nowadays many parents"], band, comment: "Comment." });
  return JSON.stringify({
    criteria: {
      taskResponse: criterion(bands[0]),
      coherenceCohesion: criterion(bands[1]),
      lexicalResource: criterion(bands[2]),
      grammaticalRange: criterion(bands[3]),
    },
    overallBand: 9,
    errors: [],
    topFixes: [1, 2, 3].map((n) => ({ title: `Fix ${n}`, explanation: "Why.", explanationBn: "কেন।" })),
    summary: "Summary.",
  });
}

/** Fake deps: replies (or errors) in order; each call takes 1000 ms of fake time. */
function fakeDeps(script: (string | ProviderError)[]) {
  let clock = 0;
  const sleeps: number[] = [];
  const deps: EvalDeps = {
    call: async () => {
      clock += 1000;
      const next = script.shift();
      if (next === undefined) throw new Error("no more replies");
      if (next instanceof ProviderError) throw next;
      return next;
    },
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
    rateLimitWaitMs: 30_000,
  };
  return { deps, sleeps };
}

describe("eval essays", () => {
  it("has exactly 2 committed sample essays, marked as not examiner-marked", () => {
    expect(sampleFiles()).toHaveLength(2);
    for (const file of sampleFiles()) {
      const parsed = evalEssaySchema.parse(readSample(file));
      expect(`${parsed.id}.json`).toBe(file);
      expect(parsed.source).toContain("not an examiner's");
    }
  });

  it("rejects an Academic Task 1 essay without a chart description, a bad id and an impossible band", () => {
    const base = { ...essay, taskNo: 1, testType: "academic" };
    expect(evalEssaySchema.safeParse({ ...base, imageDescription: undefined }).success).toBe(false);
    expect(evalEssaySchema.safeParse({ ...base, imageDescription: "A bar chart of sales by year." }).success).toBe(true);
    expect(evalEssaySchema.safeParse({ ...essay, id: "Bad Id" }).success).toBe(false);
    expect(evalEssaySchema.safeParse({ ...essay, examinerBand: 6.3 }).success).toBe(false);
  });

  it("builds the same prompt input as the app, with the task's word minimum", () => {
    const input = promptInput(essay);
    expect(input).toMatchObject({ taskNo: 2, minWords: 250, language: "en", essay: essay.essay });
    expect(input.wordCount).toBeGreaterThan(250);
    expect(promptInput({ ...essay, taskNo: 1, testType: "general" }).minWords).toBe(150);
  });
});

describe("gradeEssay", () => {
  it("uses the app's band (criteria averaged and rounded), not the model's overall band", async () => {
    const { deps } = fakeDeps([gradeReply([6, 6, 5.5, 5])]);
    expect(await gradeEssay(gemini, essay, deps)).toEqual({
      id: "sample-task2-weaker",
      examinerBand: 5.5,
      band: 5.5,
      absError: 0,
      replies: 1,
      invalidReplies: 0,
      ms: 1000,
      failure: null,
    });
  });

  it("retries once after an invalid reply and counts it", async () => {
    const { deps } = fakeDeps(["not json", gradeReply([7, 7, 7, 7])]);
    expect(await gradeEssay(gemini, essay, deps)).toMatchObject({ band: 7, absError: 1.5, replies: 2, invalidReplies: 1, ms: 2000 });
  });

  it("fails after two invalid replies", async () => {
    const { deps } = fakeDeps(["{}", "still not a grade"]);
    const outcome = await gradeEssay(gemini, essay, deps);
    expect(outcome).toMatchObject({ band: null, absError: null, replies: 2, invalidReplies: 2 });
    expect(outcome.failure).toMatch(/^invalid output:/);
  });

  it("waits after HTTP 429 and tries again, leaving the wait out of the time", async () => {
    const { deps, sleeps } = fakeDeps([new ProviderError("gemini answered HTTP 429", "rate_limit", 429), gradeReply([6, 6, 6, 6])]);
    expect(await gradeEssay(gemini, essay, deps)).toMatchObject({ band: 6, replies: 1, ms: 2000 });
    expect(sleeps).toEqual([30_000]);
  });

  it("records other failures without retrying", async () => {
    const { deps } = fakeDeps([new ProviderError("gemini answered HTTP 503", "server", 503)]);
    expect(await gradeEssay(gemini, essay, deps)).toMatchObject({ band: null, replies: 0, failure: "server: gemini answered HTTP 503" });
  });

  it("works end to end with the offline mock provider through callChat", async () => {
    const mock = mockChain()[0] as ProviderConfig;
    const outcome = await gradeEssay(mock, essay, { call: callChat, now: () => 0, sleep: async () => {}, rateLimitWaitMs: 0 });
    expect(outcome).toMatchObject({ band: 6.5, absError: 1, replies: 1, invalidReplies: 0, failure: null });
  });

  it("pauses between essays but not before the first", async () => {
    const { deps, sleeps } = fakeDeps([gradeReply([6, 6, 6, 6]), gradeReply([7, 7, 7, 7])]);
    const seen: number[] = [];
    const outcomes = await gradeAll(gemini, [essay, { ...essay, id: "second" }], { ...deps, pauseMs: 4000, onEssay: (_o, i) => seen.push(i) });
    expect(outcomes.map((o) => o.band)).toEqual([6, 7]);
    expect(sleeps).toEqual([4000]);
    expect(seen).toEqual([0, 1]);
  });
});

function outcome(over: Partial<EssayOutcome>): EssayOutcome {
  return { id: "e", examinerBand: 6, band: 6, absError: 0, replies: 1, invalidReplies: 0, ms: 2000, failure: null, ...over };
}

describe("report", () => {
  it("summarises error, accuracy within ±0.5, invalid JSON and time", () => {
    const summary = summarize("gemini", "gemini-2.5-flash", [
      outcome({ absError: 0, ms: 2000 }),
      outcome({ absError: 0.5, ms: 4000, replies: 2, invalidReplies: 1 }),
      outcome({ absError: 1.5, ms: 3000 }),
      outcome({ band: null, absError: null, replies: 0, ms: 0, failure: "server: down" }),
    ]);
    expect(summary).toEqual({
      provider: "gemini",
      model: "gemini-2.5-flash",
      essays: 4,
      graded: 3,
      meanAbsError: 0.67,
      withinHalfBand: 66.7,
      invalidJson: 25,
      avgMs: 3000,
    });
  });

  it("gives no numbers when nothing was graded", () => {
    expect(summarize("zai", "glm", [outcome({ band: null, absError: null, replies: 0, failure: "x" })])).toMatchObject({
      graded: 0,
      meanAbsError: null,
      withinHalfBand: null,
      invalidJson: null,
      avgMs: null,
    });
  });

  it("prints an aligned table", () => {
    const table = formatTable([
      summarize("gemini", "gemini-2.5-flash", [outcome({ absError: 0.5 })]),
      summarize("zai", "glm-4.7-flash", [outcome({ band: null, absError: null, replies: 0, failure: "x" })]),
    ]);
    const lines = table.split("\n");
    expect(lines[0]).toMatch(/^Provider\s+Model\s+Graded\s+MAE\s+Within ±0\.5\s+Invalid JSON\s+Avg time$/);
    expect(lines[2]).toMatch(/^gemini\s+gemini-2\.5-flash\s+1\/1\s+0\.50\s+100\.0%\s+0\.0%\s+2\.0 s$/);
    expect(lines[3]).toMatch(/^zai\s+glm-4\.7-flash\s+0\/1\s+–\s+–\s+–\s+–$/);
    expect(lines[2]?.indexOf("1/1")).toBe(lines[0]?.indexOf("Graded"));
  });

  it("names the results file by date and doesn't overwrite an earlier run", () => {
    expect(resultFileName("2026-12-06", () => false)).toBe("2026-12-06.json");
    const taken = new Set(["2026-12-06.json", "2026-12-06-2.json"]);
    expect(resultFileName("2026-12-06", (n) => taken.has(n))).toBe("2026-12-06-3.json");
  });
});
