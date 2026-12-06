import { describe, expect, it } from "vitest";
import { sttConfig, dailySpeakingLimit, type ProviderConfig } from "@/lib/grading/config";
import { mockGradingReply } from "@/lib/grading/mock-provider";
import { speakingAudioMessages, speakingTranscriptMessages } from "@/lib/grading/prompts/speaking";
import type { FetchLike } from "@/lib/grading/providers";
import { parseSpeakingGrade, speakingBand } from "@/lib/grading/speaking-schema";
import { fitAudio, gradeSpeakingJob, type SpeakingGraded, type SpeakingJob, type SpeakingWorkerDeps } from "@/lib/grading/speaking-worker";
import { transcribeWav } from "@/lib/grading/stt";
import { bulletsFromText, cueCardText, firstUnrecorded, speakingSteps, stepKey } from "@/lib/speaking/steps";
import { encodeWav, halveSampleRate, parseWav, wavDurationSec } from "@/lib/speaking/wav";

function tone(seconds: number, rate = 16_000): Float32Array {
  return Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => Math.sin(i / 10) * 0.5);
}

const answers = [
  { id: "p1-0", partNo: 1 as const, question: "Do you work or study?", durationSec: 30 },
  { id: "p2-0", partNo: 2 as const, question: "Describe a place you like.", durationSec: 90 },
];

const audioReply = mockGradingReply(speakingAudioMessages({ language: "en", answers: answers.map((a) => ({ ...a, audioBase64: "AAAA" })) }));
const textReply = mockGradingReply(speakingTranscriptMessages({ language: "en", answers: answers.map((a) => ({ ...a, transcript: "I goes there." })) }));

describe("wav", () => {
  it("encodes 16-bit mono PCM that parses back with the right length and duration", () => {
    const wav = encodeWav(tone(1.5), 16_000);
    expect(wav.byteLength).toBe(44 + 1.5 * 16_000 * 2);
    const parsed = parseWav(wav);
    expect(parsed?.sampleRate).toBe(16_000);
    expect(parsed?.samples.length).toBe(24_000);
    expect(wavDurationSec(wav)).toBeCloseTo(1.5, 5);
  });

  it("clips samples outside -1..1", () => {
    const parsed = parseWav(encodeWav(Float32Array.from([2, -2, 0]), 8000));
    expect(Array.from(parsed?.samples ?? [])).toEqual([32767, -32768, 0]);
  });

  it("rejects anything that is not a mono 16-bit WAV", () => {
    expect(parseWav(new Uint8Array(10))).toBeNull();
    expect(parseWav(new TextEncoder().encode("RIFF....WAVEjunk".padEnd(60, "x")))).toBeNull();
    expect(wavDurationSec(new Uint8Array(3))).toBe(0);
  });

  it("halves the sample rate and keeps the duration", () => {
    const wav = encodeWav(tone(2), 16_000);
    const half = halveSampleRate(wav);
    expect(parseWav(half)?.sampleRate).toBe(8000);
    expect(wavDurationSec(half)).toBeCloseTo(2, 3);
    expect(half.byteLength).toBeLessThan(wav.byteLength / 2 + 50);
  });
});

describe("fitAudio", () => {
  it("leaves small recordings alone and shrinks large ones at most twice", () => {
    const wavs = [encodeWav(tone(1), 16_000), encodeWav(tone(1), 16_000)];
    expect(fitAudio(wavs, 1_000_000)).toBe(wavs);
    const once = fitAudio(wavs, 40_000);
    expect(once.map((w) => parseWav(w)?.sampleRate)).toEqual([8000, 8000]);
    const twice = fitAudio(wavs, 10);
    expect(twice.map((w) => parseWav(w)?.sampleRate)).toEqual([4000, 4000]);
  });
});

describe("parseSpeakingGrade and speakingBand", () => {
  it("accepts the audio reply and averages all four criteria", () => {
    const parsed = parseSpeakingGrade(audioReply, true);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.grade.transcripts.map((t) => t.id)).toEqual(["p1-0", "p2-0"]);
    // (6 + 6 + 5.5 + 6.5) / 4 = 6
    expect(speakingBand(parsed.grade)).toBe(6);
  });

  it("requires a pronunciation band when the model heard the audio", () => {
    expect(parseSpeakingGrade(textReply, true)).toMatchObject({ ok: false });
    const parsed = parseSpeakingGrade(textReply, false);
    expect(parsed.ok).toBe(true);
    // Without pronunciation: (6 + 6 + 5.5) / 3 = 5.83, rounded to 6.
    if (parsed.ok) expect(speakingBand(parsed.grade)).toBe(6);
  });

  it("rejects bad bands, bad answer ids and the wrong number of fixes", () => {
    expect(parseSpeakingGrade("not json", false)).toMatchObject({ ok: false });
    const badBand = JSON.parse(audioReply);
    badBand.criteria.lexicalResource.band = 6.2;
    expect(parseSpeakingGrade(JSON.stringify(badBand), true)).toMatchObject({ ok: false });
    const badId = JSON.parse(audioReply);
    badId.transcripts[0].id = "part1";
    expect(parseSpeakingGrade(JSON.stringify(badId), true)).toMatchObject({ ok: false });
    const twoFixes = JSON.parse(audioReply);
    twoFixes.topFixes.pop();
    expect(parseSpeakingGrade(JSON.stringify(twoFixes), true)).toMatchObject({ ok: false });
  });
});

describe("speaking steps", () => {
  const card = { topic: "Describe a book you enjoyed.", bullets: ["what it was", "why you liked it"], finalLine: "and explain who you would give it to." };

  it("orders Part 1, the cue card and Part 3 with their time limits", () => {
    const steps = speakingSteps({ part1: ["a?", "b?"], part2: card, part3: ["c?"] });
    expect(steps.map(stepKey)).toEqual(["p1-0", "p1-1", "p2-0", "p3-0"]);
    expect(steps.map((s) => s.maxSeconds)).toEqual([60, 60, 120, 90]);
    expect(steps[2]?.cueCard).toEqual(card);
    expect(cueCardText(card)).toBe("Describe a book you enjoyed.\nYou should say:\n- what it was\n- why you liked it\nand explain who you would give it to.");
  });

  it("makes a single step for a custom cue card", () => {
    const steps = speakingSteps({ custom: { topic: "Describe a river.", bullets: [], finalLine: "" } });
    expect(steps).toHaveLength(1);
    expect(steps[0]?.question).toBe("Describe a river.");
  });

  it("finds the first question without a recording", () => {
    const steps = speakingSteps({ part1: ["a?", "b?"], part2: card, part3: [] });
    expect(firstUnrecorded(steps, new Set())).toBe(0);
    expect(firstUnrecorded(steps, new Set(["p1-0"]))).toBe(1);
    expect(firstUnrecorded(steps, new Set(["p1-0", "p1-1", "p2-0"]))).toBe(2);
  });

  it("reads bullets one per line, without markers or blanks, at most 5", () => {
    expect(bulletsFromText("- one\n\n• two\r\n * three\n4\n5\n6")).toEqual(["one", "two", "three", "4", "5"]);
  });
});

describe("speaking config", () => {
  it("needs an STT key and has defaults for the rest", () => {
    expect(sttConfig({})).toBeNull();
    expect(sttConfig({ STT_API_KEY: "k" })).toMatchObject({ baseUrl: "https://api.groq.com/openai/v1", model: "whisper-large-v3-turbo", apiKey: "k" });
    expect(dailySpeakingLimit({})).toBe(5);
    expect(dailySpeakingLimit({ SPEAKING_DAILY_LIMIT: "2" })).toBe(2);
  });
});

describe("transcribeWav", () => {
  it("posts the recording as a file and returns the text", async () => {
    let body: FormData | null = null;
    let url = "";
    const fetchImpl: FetchLike = async (u, init) => {
      url = u;
      body = init?.body as FormData;
      return new Response(JSON.stringify({ text: " Hello there. " }), { status: 200 });
    };
    const config = { baseUrl: "https://stt.test/v1", model: "whisper", apiKey: "k", timeoutMs: 1000 };
    await expect(transcribeWav(config, encodeWav(tone(0.1), 16_000), fetchImpl)).resolves.toBe("Hello there.");
    expect(url).toBe("https://stt.test/v1/audio/transcriptions");
    expect((body as FormData | null)?.get("model")).toBe("whisper");
  });

  it("throws on an error status", async () => {
    const fetchImpl: FetchLike = async () => new Response("busy", { status: 429 });
    const config = { baseUrl: "https://stt.test/v1", model: "whisper", apiKey: "k", timeoutMs: 1000 };
    await expect(transcribeWav(config, encodeWav(tone(0.1), 16_000), fetchImpl)).rejects.toThrow();
  });
});

describe("gradeSpeakingJob", () => {
  const job: SpeakingJob = { kind: "speaking", id: "job-1", attemptId: "att-1", userId: "u-1", tries: 0 };
  const recordings = answers.map((a) => ({ ...a, wav: encodeWav(tone(0.2), 16_000) }));

  function provider(id: ProviderConfig["id"], audio: boolean): ProviderConfig {
    return { id, baseUrl: `https://${id}.test/v1`, model: `${id}-model`, apiKey: `key-${id}`, vision: false, audio, jsonMode: true, timeoutMs: 1000 };
  }

  function reply(content: string, status = 200): Response {
    return status === 200 ? new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status }) : new Response("busy", { status });
  }

  function setup(script: Record<string, Response[]>, extra: Partial<SpeakingWorkerDeps> = {}) {
    const saved: SpeakingGraded[] = [];
    const failed: string[] = [];
    const calls: string[] = [];
    const deps: SpeakingWorkerDeps = {
      loadSpeakingContext: async () => ({ answers: recordings, language: "en", ownKey: null }),
      chainFor: () => [provider("gemini", true), provider("zai", false)],
      stt: null,
      saveSpeakingResult: async (_job, result) => {
        saved.push(result);
      },
      markSpeakingFailed: async (_job, error) => {
        failed.push(error);
      },
      fetchImpl: async (url) => {
        const host = new URL(url).host.split(".")[0] ?? "";
        calls.push(host);
        const next = script[host]?.shift();
        if (!next) throw new Error(`unexpected call to ${host}`);
        return next;
      },
      ...extra,
    };
    return { deps, saved, failed, calls };
  }

  it("grades from the audio with the listening provider first", async () => {
    const { deps, saved, calls } = setup({ gemini: [reply(audioReply)] });
    await expect(gradeSpeakingJob(job, deps)).resolves.toBe("done");
    expect(calls).toEqual(["gemini"]);
    expect(saved[0]?.provider).toBe("gemini");
    expect(saved[0]?.grade.criteria.pronunciation?.band).toBe(6.5);
    expect(saved[0]?.band).toBe(6);
  });

  it("falls back to speech-to-text and the text chain, with pronunciation not assessed", async () => {
    const transcribed: number[] = [];
    const { deps, saved, calls } = setup(
      { gemini: [reply("", 503), reply("", 503)], zai: [reply(textReply)] },
      {
        transcribe: async (wav) => {
          transcribed.push(wav.byteLength);
          return `our transcript ${transcribed.length}`;
        },
      },
    );
    await expect(gradeSpeakingJob(job, deps)).resolves.toBe("done");
    expect(transcribed).toHaveLength(2);
    expect(calls.at(-1)).toBe("zai");
    expect(saved[0]?.provider).toBe("zai + speech-to-text");
    expect(saved[0]?.grade.criteria.pronunciation).toBeNull();
    expect(saved[0]?.grade.transcripts).toEqual([
      { id: "p1-0", text: "our transcript 1" },
      { id: "p2-0", text: "our transcript 2" },
    ]);
  });

  it("fails clearly when the audio provider fails and no speech-to-text is set", async () => {
    const { deps, saved, failed } = setup({ gemini: [reply("", 503), reply("", 503)] });
    await expect(gradeSpeakingJob(job, deps)).resolves.toBe("failed");
    expect(saved).toHaveLength(0);
    expect(failed[0]).toContain("speech-to-text: not configured");
  });

  it("fails when speech-to-text throws, and when the recordings are gone", async () => {
    const broken = setup({}, { chainFor: () => [provider("zai", false)], transcribe: async () => Promise.reject(new Error("quota")) });
    await expect(gradeSpeakingJob(job, broken.deps)).resolves.toBe("failed");
    expect(broken.failed[0]).toContain("speech-to-text: quota");

    const empty = setup({}, { loadSpeakingContext: async () => null });
    await expect(gradeSpeakingJob(job, empty.deps)).resolves.toBe("failed");
    expect(empty.failed[0]).toContain("no longer exist");
  });
});
