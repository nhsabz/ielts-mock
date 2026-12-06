import { describe, expect, it } from "vitest";
import { annotateEssay, highlightedCount } from "@/lib/grading/annotate";
import { roundBand, taskBand, writingBand } from "@/lib/grading/bands";
import { chainFor, dailyEssayLimit, defaultChain, type ProviderConfig } from "@/lib/grading/config";
import { mockGradingReply } from "@/lib/grading/mock-provider";
import { describeSvg, textOnlyWritingMessages, writingMessages, type WritingPromptInput } from "@/lib/grading/prompts/writing";
import { runWithFallback, type FetchLike } from "@/lib/grading/providers";
import { parseWritingGrade } from "@/lib/grading/schema";
import { decryptSecret, encryptSecret, keyHint } from "@/lib/grading/secret-box";
import { processNextJob, runWorker, type GradingJob, type WorkerDeps } from "@/lib/grading/worker";

const input: WritingPromptInput = {
  taskNo: 2,
  testType: "academic",
  prompt: "Some people think cities should ban cars. Discuss.",
  essay: "Cities are crowded and cars make the air dirty.",
  wordCount: 9,
  minWords: 250,
  language: "bn",
};

const validReply = mockGradingReply(writingMessages(input));

function provider(id: ProviderConfig["id"], extra: Partial<ProviderConfig> = {}): ProviderConfig {
  return { id, baseUrl: `https://${id}.test/v1`, model: `${id}-model`, apiKey: `key-${id}`, vision: false, jsonMode: true, timeoutMs: 1000, ...extra };
}

function reply(content: string, status = 200): Response {
  return status === 200
    ? new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })
    : new Response("busy", { status });
}

/** A fake fetch answering per provider host from a queue of responses. */
function fakeFetch(script: Record<string, (Response | Error)[]>) {
  const calls: string[] = [];
  const fetchImpl: FetchLike = async (url) => {
    const host = new URL(url).host.split(".")[0] ?? "";
    calls.push(host);
    const next = script[host]?.shift();
    if (!next) throw new Error(`unexpected call to ${host}`);
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetchImpl, calls };
}

describe("parseWritingGrade", () => {
  it("accepts a valid reply, also inside ```json fences", () => {
    expect(parseWritingGrade(validReply).ok).toBe(true);
    expect(parseWritingGrade("Here you go:\n```json\n" + validReply + "\n```").ok).toBe(true);
  });

  it("rejects broken JSON and wrong shapes", () => {
    expect(parseWritingGrade("not json")).toMatchObject({ ok: false });
    expect(parseWritingGrade('{"criteria": {}}')).toMatchObject({ ok: false });
    const wrongBand = JSON.parse(validReply);
    wrongBand.criteria.lexicalResource.band = 6.3;
    expect(parseWritingGrade(JSON.stringify(wrongBand))).toMatchObject({ ok: false });
    const twoFixes = JSON.parse(validReply);
    twoFixes.topFixes = twoFixes.topFixes.slice(0, 2);
    expect(parseWritingGrade(JSON.stringify(twoFixes))).toMatchObject({ ok: false });
  });

  it("accepts bands sent as strings", () => {
    const value = JSON.parse(validReply);
    value.overallBand = "6.5";
    expect(parseWritingGrade(JSON.stringify(value)).ok).toBe(true);
  });
});

describe("band rounding", () => {
  it("rounds averages the official way", () => {
    expect(roundBand(6.125)).toBe(6);
    expect(roundBand(6.25)).toBe(6.5);
    expect(roundBand(6.625)).toBe(6.5);
    expect(roundBand(6.75)).toBe(7);
    expect(roundBand(6.875)).toBe(7);
    expect(roundBand(9.4)).toBe(9);
  });

  it("averages the four criteria for a task", () => {
    const criteria = (bands: number[]) => ({
      criteria: {
        taskResponse: { band: bands[0] ?? 0, evidence: ["x"], comment: "c" },
        coherenceCohesion: { band: bands[1] ?? 0, evidence: ["x"], comment: "c" },
        lexicalResource: { band: bands[2] ?? 0, evidence: ["x"], comment: "c" },
        grammaticalRange: { band: bands[3] ?? 0, evidence: ["x"], comment: "c" },
      },
    });
    expect(taskBand(criteria([6, 6, 6.5, 6]))).toBe(6);
    expect(taskBand(criteria([6, 6.5, 6.5, 6]))).toBe(6.5);
    expect(taskBand(criteria([7, 7, 6.5, 7]))).toBe(7);
  });

  it("weights Task 2 double in the Writing band", () => {
    expect(writingBand(6, 7)).toBe(6.5);
    expect(writingBand(6.5, 7.5)).toBe(7);
    expect(writingBand(5, 6)).toBe(5.5);
    expect(writingBand(null, 6.5)).toBe(6.5);
    expect(writingBand(null, null)).toBeNull();
  });
});

describe("provider config", () => {
  it("builds the chain in order and skips providers without a key", () => {
    expect(defaultChain({ GEMINI_API_KEY: "g", ZAI_API_KEY: "z", OPENROUTER_API_KEY: "o" }).map((p) => p.id)).toEqual([
      "gemini",
      "zai",
      "openrouter",
    ]);
    expect(defaultChain({ OPENROUTER_API_KEY: "o" }).map((p) => p.id)).toEqual(["openrouter"]);
    expect(defaultChain({ GEMINI_API_KEY: "g", GEMINI_MODEL: "gemini-x" })[0]?.model).toBe("gemini-x");
  });

  it("puts the user's own key first", () => {
    const chain = chainFor({ provider: "openrouter", apiKey: "mine" }, { GEMINI_API_KEY: "g" });
    expect(chain.map((p) => [p.id, p.ownKey ?? false])).toEqual([
      ["openrouter", true],
      ["gemini", false],
    ]);
  });

  it("reads the daily limit with a default of 10", () => {
    expect(dailyEssayLimit({})).toBe(10);
    expect(dailyEssayLimit({ GRADING_DAILY_LIMIT: "3" })).toBe(3);
    expect(dailyEssayLimit({ GRADING_DAILY_LIMIT: "abc" })).toBe(10);
  });
});

describe("runWithFallback", () => {
  const parse = (text: string) => {
    const parsed = parseWritingGrade(text);
    return parsed.ok ? ({ ok: true, value: parsed.grade } as const) : parsed;
  };

  it("moves to the next provider on 429, 5xx and timeouts", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    const { fetchImpl, calls } = fakeFetch({
      gemini: [reply("", 429)],
      zai: [reply("", 503)],
      openrouter: [timeout],
      backup: [reply(validReply)],
    });
    const result = await runWithFallback({
      chain: [provider("gemini"), provider("zai"), provider("openrouter"), provider("gemini", { baseUrl: "https://backup.test/v1" })],
      messages: writingMessages(input),
      parse,
      fetchImpl,
    });
    expect(calls).toEqual(["gemini", "zai", "openrouter", "backup"]);
    expect(result.ok).toBe(true);
    expect(result.attempts.map((a) => a.kind)).toEqual(["rate_limit", "server", "timeout"]);
  });

  it("retries a provider once on invalid JSON before moving on", async () => {
    const { fetchImpl, calls } = fakeFetch({
      gemini: [reply("oops"), reply(validReply)],
    });
    const result = await runWithFallback({ chain: [provider("gemini"), provider("zai")], messages: writingMessages(input), parse, fetchImpl });
    expect(calls).toEqual(["gemini", "gemini"]);
    expect(result).toMatchObject({ ok: true, provider: "gemini" });

    const second = fakeFetch({ gemini: [reply("oops"), reply("still oops")], zai: [reply(validReply)] });
    const fallback = await runWithFallback({
      chain: [provider("gemini"), provider("zai")],
      messages: writingMessages(input),
      parse,
      fetchImpl: second.fetchImpl,
    });
    expect(second.calls).toEqual(["gemini", "gemini", "zai"]);
    expect(fallback).toMatchObject({ ok: true, provider: "zai" });
  });

  it("fails with every attempt listed when all providers fail", async () => {
    const { fetchImpl } = fakeFetch({ gemini: [reply("", 500)], zai: [reply("", 429)] });
    const result = await runWithFallback({ chain: [provider("gemini"), provider("zai")], messages: writingMessages(input), parse, fetchImpl });
    expect(result.ok).toBe(false);
    expect(result.attempts.map((a) => a.provider)).toEqual(["gemini", "zai"]);
  });

  it("sends chart images only to vision models", async () => {
    const withImage = { ...input, taskNo: 1 as const, imageDataUrl: "data:image/png;base64,AAAA" };
    const { fetchImpl, calls } = fakeFetch({ gemini: [reply(validReply)] });
    const result = await runWithFallback({
      chain: [provider("zai"), provider("gemini", { vision: true })],
      messages: writingMessages(withImage),
      textOnlyMessages: textOnlyWritingMessages(withImage),
      parse,
      fetchImpl,
    });
    expect(calls).toEqual(["gemini"]);
    expect(result.attempts[0]).toMatchObject({ provider: "zai", error: "cannot read images" });
  });
});

describe("prompts", () => {
  it("asks for evidence before bands and Bangla explanations", () => {
    const [system] = writingMessages(input);
    expect(system?.content).toContain("first list 1-6 exact quotes");
    expect(system?.content).toContain("Bangla script");
  });

  it("turns an SVG chart into text", () => {
    const text = describeSvg('<svg><title>Sales</title><desc>A: 40%</desc><text x="1">2005</text></svg>');
    expect(text).toBe("Sales\nA: 40%\nLabels: 2005");
  });
});

describe("worker", () => {
  function deps(overrides: Partial<WorkerDeps> = {}, queue: GradingJob[] = []) {
    const saved: unknown[] = [];
    const failed: string[] = [];
    const base: WorkerDeps = {
      claimNextJob: async () => queue.shift() ?? null,
      loadContext: async () => ({ input, ownKey: null }),
      chainFor: () => [provider("mock")],
      saveResult: async (job, result) => void saved.push({ job: job.id, band: result.band, provider: result.provider }),
      markFailed: async (job, error) => void failed.push(`${job.id}: ${error}`),
      ...overrides,
    };
    return { deps: base, saved, failed };
  }
  const job = (id: string): GradingJob => ({ id, submissionId: `s-${id}`, userId: "u", tries: 1 });

  it("grades queued jobs one after another and stops when the queue is empty", async () => {
    const { deps: d, saved } = deps({}, [job("a"), job("b")]);
    const run = await runWorker(d);
    expect(run).toEqual({ processed: 2, outcomes: ["done", "done"] });
    expect(saved).toEqual([
      { job: "a", band: 4, provider: "mock" },
      { job: "b", band: 4, provider: "mock" },
    ]);
  });

  it("marks a job failed when every provider fails", async () => {
    const { fetchImpl } = fakeFetch({ gemini: [reply("", 429)] });
    const { deps: d, failed } = deps({ chainFor: () => [provider("gemini")], fetchImpl }, [job("a")]);
    expect(await processNextJob(d)).toBe("failed");
    expect(failed[0]).toContain("gemini: gemini answered HTTP 429");
  });

  it("marks a job failed when no provider is configured or the essay is gone", async () => {
    const none = deps({ chainFor: () => [] }, [job("a")]);
    expect(await processNextJob(none.deps)).toBe("failed");
    expect(none.failed[0]).toContain("No grading provider is configured");
    const gone = deps({ loadContext: async () => null }, [job("b")]);
    expect(await processNextJob(gone.deps)).toBe("failed");
  });

  it("is idle with an empty queue and respects maxJobs", async () => {
    expect(await processNextJob(deps().deps)).toBe("idle");
    const { deps: d } = deps({}, [job("a"), job("b"), job("c")]);
    expect((await runWorker(d, { maxJobs: 2 })).processed).toBe(2);
  });
});

describe("secret box", () => {
  const secret = "a-long-enough-test-secret";

  it("round-trips and hides the key", () => {
    const boxed = encryptSecret("AIzaSy-test-key-1234", secret);
    expect(boxed).not.toContain("AIzaSy");
    expect(decryptSecret(boxed, secret)).toBe("AIzaSy-test-key-1234");
    expect(keyHint("AIzaSy-test-key-1234")).toBe("1234");
  });

  it("refuses tampered values and the wrong secret", () => {
    const boxed = encryptSecret("value", secret);
    const parts = boxed.split(":");
    parts[3] = Buffer.from("other").toString("base64");
    expect(decryptSecret(parts.join(":"), secret)).toBeNull();
    expect(decryptSecret(boxed, "another-long-secret-value")).toBeNull();
    expect(() => encryptSecret("x", "short")).toThrow();
  });
});

describe("annotateEssay", () => {
  it("splits the essay around quoted errors in reading order", () => {
    const segments = annotateEssay("People goes to work. They is tired.", ["They is", "People goes"]);
    expect(segments).toEqual([
      { text: "People goes", errorIndex: 1 },
      { text: " to work. " },
      { text: "They is", errorIndex: 0 },
      { text: " tired." },
    ]);
    expect(highlightedCount(segments)).toBe(2);
  });

  it("matches case-insensitively, skips missing and overlapping quotes", () => {
    const segments = annotateEssay("In conclusion, cars are bad.", ["in conclusion", "not there", "conclusion, cars", "x"]);
    expect(segments.filter((s) => s.errorIndex !== undefined)).toEqual([{ text: "In conclusion", errorIndex: 0 }]);
    expect(segments.map((s) => s.text).join("")).toBe("In conclusion, cars are bad.");
  });

  it("highlights a repeated phrase at its next free position", () => {
    const segments = annotateEssay("a lot of a lot of", ["a lot of", "a lot of"]);
    expect(highlightedCount(segments)).toBe(2);
  });
});
