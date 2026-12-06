import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/attempts/types";
import { dailyTutorLimit, mockChain, providerFor, type ProviderConfig } from "@/lib/grading/config";
import { tutorMessages, tutorSystemPrompt, TUTOR_MARKER } from "@/lib/grading/prompts/tutor";
import { ProviderError, streamChat, type FetchLike } from "@/lib/grading/providers";
import type { Profile } from "@/lib/profile/schema";
import { sendTutorMessage } from "@/lib/tutor/client";
import { buildTutorContext } from "@/lib/tutor/context";
import { encodeEvent, parseEvents } from "@/lib/tutor/events";
import { MAX_MESSAGE_CHARS, startOfUtcDay, titleFrom, tutorRequestSchema } from "@/lib/tutor/schema";
import { streamWithFallback } from "@/lib/tutor/stream";

const encoder = new TextEncoder();

function bodyOf(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

const sse = (...pieces: string[]) => [
  ...pieces.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`),
  "data: [DONE]\n\n",
];

async function collect(gen: AsyncGenerator<string>): Promise<string> {
  let text = "";
  for await (const piece of gen) text += piece;
  return text;
}

const gemini = providerFor("gemini", "test-key", {});
const zai = providerFor("zai", "test-key", {});

describe("streamChat", () => {
  it("reads text pieces from a server-sent-events body, even when lines are split across chunks", async () => {
    const [first = "", ...rest] = sse("Hello", " there", "!");
    const fetchImpl: FetchLike = async (_url, init) => {
      expect(JSON.parse(String(init.body))).toMatchObject({ stream: true, model: gemini.model });
      return new Response(bodyOf([first.slice(0, 10), first.slice(10), ...rest]), { status: 200 });
    };
    expect(await collect(streamChat(gemini, [{ role: "user", content: "hi" }], fetchImpl))).toBe("Hello there!");
  });

  it("throws a rate-limit error on HTTP 429 before sending anything", async () => {
    const fetchImpl: FetchLike = async () => new Response("slow down", { status: 429 });
    await expect(collect(streamChat(gemini, [], fetchImpl))).rejects.toMatchObject({ kind: "rate_limit", status: 429 });
  });

  it("treats a broken event as invalid output", async () => {
    const fetchImpl: FetchLike = async () => new Response(bodyOf(["data: {not json\n\n"]), { status: 200 });
    await expect(collect(streamChat(gemini, [], fetchImpl))).rejects.toMatchObject({ kind: "invalid_output" });
  });

  it("streams the offline mock reply word by word", async () => {
    const [mock] = mockChain();
    const system = tutorSystemPrompt("explain", "en", "Target band: 7");
    const text = await collect(streamChat(mock as ProviderConfig, tutorMessages(system, [], "What is TFNG?")));
    expect(text).toBe('Test-mode tutor reply (explain a concept). You asked: "What is TFNG?". Target band: 7. Messages: 1.');
  });
});

describe("streamWithFallback", () => {
  type Script = (provider: ProviderConfig) => AsyncGenerator<string>;
  const run = (script: Script, maxChars = 1000) => {
    const pieces: string[] = [];
    const logs: string[] = [];
    const outcome = streamWithFallback({
      chain: [gemini, zai],
      messages: [],
      maxChars,
      onText: (t) => pieces.push(t),
      log: (l) => logs.push(l),
      stream: (provider) => script(provider),
    });
    return outcome.then((o) => ({ outcome: o, text: pieces.join(""), logs }));
  };

  it("moves to the next provider when one fails before sending text", async () => {
    const { outcome, text, logs } = await run(async function* (provider) {
      if (provider.id === "gemini") throw new ProviderError("gemini answered HTTP 429", "rate_limit", 429);
      yield "From Z.ai";
    });
    expect(outcome).toEqual({ status: "done", provider: "zai", model: zai.model });
    expect(text).toBe("From Z.ai");
    expect(logs).toContain("tutor: zai (glm-4.7-flash) answered");
  });

  it("skips a provider that sends an empty reply", async () => {
    const { outcome } = await run(async function* (provider) {
      if (provider.id === "zai") yield "ok";
    });
    expect(outcome).toMatchObject({ status: "done", provider: "zai" });
  });

  it("keeps the text and reports cut_off when the stream breaks after it started", async () => {
    const { outcome, text } = await run(async function* () {
      yield "Half an ";
      throw new ProviderError("gemini stopped sending", "timeout");
    });
    expect(outcome).toMatchObject({ status: "cut_off", provider: "gemini" });
    expect(text).toBe("Half an ");
  });

  it("fails with every attempt when no provider answers", async () => {
    const { outcome } = await run(async function* (provider) {
      throw new ProviderError(`${provider.id} answered HTTP 503`, "server", 503);
    });
    expect(outcome.status).toBe("failed");
    expect(outcome.status === "failed" && outcome.attempts.map((a) => a.kind)).toEqual(["server", "server"]);
  });

  it("stops at the longest allowed reply", async () => {
    const { outcome, text } = await run(async function* () {
      yield "abcdef";
      yield "ghij";
    }, 8);
    expect(outcome.status).toBe("done");
    expect(text).toBe("abcdefgh");
  });
});

describe("reply events", () => {
  it("round-trips events and keeps an unfinished line for later", () => {
    const stream = encodeEvent({ type: "text", text: "Hi\nthere" }) + encodeEvent({ type: "done" }) + '{"type":"te';
    const { events, rest } = parseEvents(stream);
    expect(events).toEqual([{ type: "text", text: "Hi\nthere" }, { type: "done" }]);
    expect(rest).toBe('{"type":"te');
  });

  it("drops lines that are not valid events", () => {
    expect(parseEvents('not json\n{"type":"nope"}\n{"type":"failed"}\n').events).toEqual([{ type: "failed" }]);
  });
});

describe("tutor request and helpers", () => {
  const id = "4b1c2d3e-1111-4222-8333-944455556666";

  it("accepts a message to an existing chat or a new chat with its mode and language", () => {
    expect(tutorRequestSchema.safeParse({ conversationId: id, message: " Hi " }).data).toEqual({ conversationId: id, message: "Hi" });
    expect(tutorRequestSchema.safeParse({ conversationId: null, mode: "review", language: "bn", message: "Check this" }).success).toBe(true);
  });

  it("rejects an empty or too long message, a new chat without a mode, and a bad id", () => {
    expect(tutorRequestSchema.safeParse({ conversationId: id, message: "   " }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ conversationId: id, message: "x".repeat(MAX_MESSAGE_CHARS + 1) }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ conversationId: null, message: "Hi" }).success).toBe(false);
    expect(tutorRequestSchema.safeParse({ conversationId: "abc", message: "Hi" }).success).toBe(false);
  });

  it("titles a chat with the start of its first message on one line", () => {
    expect(titleFrom("How do I\n  tell False from Not Given?")).toBe("How do I tell False from Not Given?");
    const long = titleFrom("word ".repeat(30));
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith("...")).toBe(true);
  });

  it("resets the daily count at midnight UTC", () => {
    expect(startOfUtcDay(new Date("2026-12-06T23:30:00+06:00"))).toBe("2026-12-06T00:00:00.000Z");
  });

  it("allows 50 messages a day unless TUTOR_DAILY_LIMIT says otherwise", () => {
    expect(dailyTutorLimit({})).toBe(50);
    expect(dailyTutorLimit({ TUTOR_DAILY_LIMIT: "5" })).toBe(5);
    expect(dailyTutorLimit({ TUTOR_DAILY_LIMIT: "-1" })).toBe(50);
  });
});

function attempt(over: Partial<Attempt>): Attempt {
  return {
    id: "a1",
    userId: "u1",
    skill: "reading",
    testId: "reading-sample-1",
    mode: "practice",
    timed: false,
    durationMin: null,
    startedAt: "2026-12-01T10:00:00.000Z",
    submittedAt: "2026-12-01T10:20:00.000Z",
    answers: {},
    state: {},
    rawScore: 30,
    totalQuestions: 40,
    band: 6.5,
    timeSpentSec: null,
    result: null,
    ...over,
  };
}

const profile: Profile = {
  userId: "u1",
  displayName: "Rina",
  targetBand: 7,
  examDate: "2026-12-31",
  testType: "academic",
  language: "en",
};

describe("tutor context", () => {
  const now = Date.parse("2026-12-06T06:00:00Z");

  it("describes the profile, results and this week of the study plan", () => {
    const text = buildTutorContext({
      profile,
      attempts: [attempt({}), attempt({ id: "w1", skill: "writing", testId: null, band: null, rawScore: null, totalQuestions: null, submittedAt: "2026-12-02T10:00:00.000Z" })],
      plan: {
        startDate: "2026-11-27",
        plan: {
          summary: "Focus on Writing.",
          summaryBn: "Writing-এ জোর দিন।",
          weeks: [
            { week: 1, focus: "Task 2 structure", focusBn: "x", goals: ["Write 2 essays"], goalsBn: ["x"] },
            { week: 2, focus: "Reading speed", focusBn: "x", goals: ["Two timed tests"], goalsBn: ["x"] },
          ],
        },
      },
      todaysTasks: [{ title: "Reading test", done: true }],
      now,
    });
    expect(text).toContain("Target band: 7");
    expect(text).toContain("Exam date: 2026-12-31 (25 days away)");
    expect(text).toContain("Latest band per skill: reading 6.5, listening no result yet, writing no result yet, speaking no result yet");
    expect(text).toContain("- 2026-12-02: writing practice, band pending");
    expect(text).toContain("- 2026-12-01: reading practice, band 6.5, 30/40 correct");
    expect(text).toContain("This week (week 2) focus: Reading speed. Goals: Two timed tests");
    expect(text).toContain("- Reading test (done)");
  });

  it("says when there are no results or plan yet", () => {
    const text = buildTutorContext({ profile: { ...profile, examDate: undefined }, attempts: [], plan: null, todaysTasks: [], now });
    expect(text).toContain("Exam date: not set");
    expect(text).toContain("Overall estimate: not enough results yet");
    expect(text).toContain("Study plan: none yet");
  });
});

describe("tutor prompt", () => {
  it("includes the marker, the mode, the language rule and the student context", () => {
    const prompt = tutorSystemPrompt("review", "bn", "Target band: 6.5");
    expect(prompt.startsWith(TUTOR_MARKER)).toBe(true);
    expect(prompt).toContain("Mode: review a mistake.");
    expect(prompt).toContain("reply in Bangla");
    expect(prompt).toContain("About the student:\nTarget band: 6.5");
  });

  it("sends the system prompt, then the history, then the new message", () => {
    const messages = tutorMessages("SYS", [{ role: "user", content: "Q1" }, { role: "assistant", content: "A1" }], "Q2");
    expect(messages.map((m) => `${m.role}:${m.content}`)).toEqual(["system:SYS", "user:Q1", "assistant:A1", "user:Q2"]);
  });
});

describe("sendTutorMessage", () => {
  const input = { conversationId: null, mode: "explain", language: "en", message: "Hi" } as const;

  it("passes streamed text on and returns how the reply ended with the chat id", async () => {
    const fetchImpl = (async () =>
      new Response(bodyOf([encodeEvent({ type: "text", text: "Hel" }), encodeEvent({ type: "text", text: "lo" }) + encodeEvent({ type: "done" })]), {
        status: 200,
        headers: { "X-Conversation-Id": "c1" },
      })) as typeof fetch;
    const pieces: string[] = [];
    expect(await sendTutorMessage(input, (t) => pieces.push(t), fetchImpl)).toEqual({ kind: "ended", ending: "done", conversationId: "c1" });
    expect(pieces.join("")).toBe("Hello");
  });

  it("returns the limit when the server refuses", async () => {
    const fetchImpl = (async () => Response.json({ error: "limit", limit: 50 }, { status: 429 })) as typeof fetch;
    expect(await sendTutorMessage(input, () => {}, fetchImpl)).toEqual({ kind: "refused", error: "limit", limit: 50 });
  });

  it("treats a stream that stops without an end event as cut off", async () => {
    const fetchImpl = (async () => new Response(bodyOf([encodeEvent({ type: "text", text: "Part" })]), { status: 200 })) as typeof fetch;
    expect(await sendTutorMessage(input, () => {}, fetchImpl)).toMatchObject({ ending: "cut_off" });
  });

  it("reports a failure when the network is down", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("offline");
    }) as typeof fetch;
    expect(await sendTutorMessage(input, () => {}, fetchImpl)).toMatchObject({ kind: "ended", ending: "failed" });
  });
});
