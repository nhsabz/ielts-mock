import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  contentTypeFor,
  importTest,
  loadContentDir,
  storagePathFor,
  toImportPayload,
  type ImportClient,
  type ImportFs,
} from "@/lib/content/import";
import { contentTestSchema } from "@/lib/content/schema";

const ROOT = path.join("root");

function writingJson(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    id: "writing-a",
    skill: "writing",
    title: "Writing A",
    type: "academic",
    difficulty: "easy",
    source: "unit test",
    task1: { prompt: "Describe the chart.", image: "media/chart.png" },
    task2: { prompt: "Discuss both views." },
    ...overrides,
  });
}

/** In-memory file system: path -> contents. */
function fakeFs(files: Record<string, string>): ImportFs {
  return {
    listJsonFiles: async () => Object.keys(files).filter((f) => f.endsWith(".json")),
    readText: async (file) => files[file],
    readBytes: async (file) => new TextEncoder().encode(files[file]),
    exists: async (file) => file in files,
  };
}

function fakeClient(options: { rpcError?: string; uploadError?: string } = {}) {
  const upload = vi.fn(async () => ({ error: options.uploadError ? { message: options.uploadError } : null }));
  const rpc = vi.fn(async () => ({ error: options.rpcError ? { message: options.rpcError } : null }));
  const updates: { values: unknown; testId: string; partNo: number }[] = [];
  const client: ImportClient = {
    rpc,
    storage: { from: () => ({ upload }) },
    from: () => ({
      update: (values) => ({
        eq: (_c, testId) => ({
          eq: async (_d, partNo) => {
            updates.push({ values, testId, partNo });
            return { error: null };
          },
        }),
      }),
    }),
  };
  return { client, upload, rpc, updates };
}

describe("loadContentDir", () => {
  it("loads valid files and reports invalid ones with readable problems", async () => {
    const fs = fakeFs({
      [path.join(ROOT, "a.json")]: writingJson(),
      [path.join(ROOT, "media", "chart.png")]: "png",
      [path.join(ROOT, "broken.json")]: "{ not json",
      [path.join(ROOT, "bad.json")]: writingJson({ id: "writing-b", difficulty: "impossible" }),
    });

    const { tests, problems } = await loadContentDir(ROOT, fs);

    expect(tests.map((t) => t.test.id)).toEqual(["writing-a"]);
    expect(problems).toHaveLength(2);
    expect(problems.find((p) => p.file.endsWith("broken.json"))?.problems[0]).toMatch(/Not valid JSON/);
    expect(problems.find((p) => p.file.endsWith("bad.json"))?.problems[0]).toMatch(/^difficulty:/);
  });

  it("reports missing media files and duplicate ids", async () => {
    const fs = fakeFs({
      [path.join(ROOT, "a.json")]: writingJson(),
      [path.join(ROOT, "media", "chart.png")]: "png",
      [path.join(ROOT, "b.json")]: writingJson(),
      [path.join(ROOT, "c.json")]: writingJson({ id: "writing-c", task1: { prompt: "x", image: "media/nope.png" } }),
    });

    const { tests, problems } = await loadContentDir(ROOT, fs);

    expect(tests).toHaveLength(1);
    expect(problems.map((p) => p.problems[0])).toEqual([
      expect.stringMatching(/also used by/),
      "media file not found: media/nope.png",
    ]);
  });
});

describe("toImportPayload", () => {
  it("maps a Reading test to parts, groups, questions and answers", () => {
    const test = contentTestSchema.parse({
      id: "reading-a",
      skill: "reading",
      title: "Reading A",
      type: "general",
      difficulty: "medium",
      source: "unit test",
      passages: [1, 2, 3].map((n) => ({
        title: `Passage ${n}`,
        text: "Text",
        groups: [
          {
            type: "tfng",
            instructions: "Choose TRUE, FALSE or NOT GIVEN.",
            questions: [{ number: n, text: `Statement ${n}`, answers: ["TRUE"] }],
          },
        ],
      })),
    });

    const payload = toImportPayload(test);

    expect(payload.test).toEqual({
      id: "reading-a",
      skill: "reading",
      type: "general",
      title: "Reading A",
      difficulty: "medium",
      source: "unit test",
      duration_min: 60,
      published: true,
    });
    expect(payload.parts).toHaveLength(3);
    expect(payload.parts[1]).toMatchObject({ part_no: 2, title: "Passage 2", passage_text: "Text" });
    expect(payload.parts[1].groups[0]).toMatchObject({
      position: 1,
      type: "tfng",
      questions: [{ number: 2, text: "Statement 2", options: null, answers: ["TRUE"] }],
    });
  });

  it("maps Writing tasks to parts 1 and 2 with storage paths for images", () => {
    const test = contentTestSchema.parse(JSON.parse(writingJson()));
    const payload = toImportPayload(test);
    expect(payload.parts.map((p) => [p.part_no, p.prompt, p.image_path, p.min_words])).toEqual([
      [1, "Describe the chart.", "writing-a/media/chart.png", 150],
      [2, "Discuss both views.", null, 250],
    ]);
  });
});

describe("importTest sample answers", () => {
  it("stores Writing sample answers in their own column, after import_test", async () => {
    const answer = "A sample answer that is long enough to pass the schema check for model answers.";
    const fs = fakeFs({
      [path.join(ROOT, "a.json")]: writingJson({ task2: { prompt: "Discuss both views.", modelAnswer: answer } }),
      [path.join(ROOT, "media", "chart.png")]: "png",
    });
    const { tests } = await loadContentDir(ROOT, fs);
    const { client, rpc, updates } = fakeClient();
    await importTest(tests[0], client, fs);
    expect(rpc).toHaveBeenCalledOnce();
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(answer);
    expect(updates).toEqual([{ values: { model_answer: answer }, testId: "writing-a", partNo: 2 }]);
  });
});

describe("importTest", () => {
  const files = {
    [path.join(ROOT, "a.json")]: writingJson(),
    [path.join(ROOT, "media", "chart.png")]: "png",
  };

  it("uploads media with upsert, then calls import_test", async () => {
    const fs = fakeFs(files);
    const { tests } = await loadContentDir(ROOT, fs);
    const { client, upload, rpc } = fakeClient();

    await importTest(tests[0], client, fs);

    expect(upload).toHaveBeenCalledWith("writing-a/media/chart.png", expect.any(Uint8Array), {
      upsert: true,
      contentType: "image/png",
    });
    expect(rpc).toHaveBeenCalledWith("import_test", { payload: toImportPayload(tests[0].test) });
  });

  it("stops with a clear error when an upload fails", async () => {
    const fs = fakeFs(files);
    const { tests } = await loadContentDir(ROOT, fs);
    const { client, rpc } = fakeClient({ uploadError: "bucket not found" });

    await expect(importTest(tests[0], client, fs)).rejects.toThrow(/upload of media\/chart.png failed: bucket not found/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("reports database errors", async () => {
    const fs = fakeFs(files);
    const { tests } = await loadContentDir(ROOT, fs);
    const { client } = fakeClient({ rpcError: "permission denied" });

    await expect(importTest(tests[0], client, fs)).rejects.toThrow(/database import failed: permission denied/);
  });
});

describe("small helpers", () => {
  it("builds storage paths and content types", () => {
    expect(storagePathFor("t-1", "./media/a.mp3")).toBe("t-1/media/a.mp3");
    expect(contentTypeFor("x/y.SVG")).toBe("image/svg+xml");
    expect(contentTypeFor("x/y.wav")).toBe("audio/wav");
    expect(contentTypeFor("x/y.txt")).toBe("application/octet-stream");
  });
});
