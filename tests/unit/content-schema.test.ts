import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  answerModeFor,
  contentTestSchema,
  mediaPathsOf,
  questionCount,
  readingTestSchema,
  type ReadingTestContent,
} from "@/lib/content/schema";

const SAMPLES = path.join(process.cwd(), "content", "samples");

/** Sample tests (diagnostic sets and vocabulary decks live in their own folders, checked in their own tests). */
const OTHER_FOLDERS = ["diagnostic", "vocabulary"];
function sampleFiles(): string[] {
  return readdirSync(SAMPLES, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".json") && !OTHER_FOLDERS.some((dir) => file.startsWith(`${dir}${path.sep}`) || file.startsWith(`${dir}/`)))
    .map((file) => path.join(SAMPLES, file));
}

function readSample(name: string): unknown {
  const file = sampleFiles().find((f) => path.basename(f) === name);
  if (!file) throw new Error(`missing sample ${name}`);
  return JSON.parse(readFileSync(file, "utf8"));
}

function issues(input: unknown): string[] {
  const result = contentTestSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

describe("committed sample tests", () => {
  it("has exactly 2 samples per skill", () => {
    const skills = sampleFiles().map((f) => (JSON.parse(readFileSync(f, "utf8")) as { skill: string }).skill);
    for (const skill of ["reading", "listening", "writing", "speaking"]) {
      expect(skills.filter((s) => s === skill)).toHaveLength(2);
    }
  });

  it.each(sampleFiles().map((f) => [path.basename(f), f]))("%s is valid and marked as an original sample", (_name, file) => {
    const json = JSON.parse(readFileSync(file, "utf8"));
    expect(issues(json)).toEqual([]);
    expect(json.source).toBe("original sample");
  });

  it("together cover every Reading/Listening question type", () => {
    const types = new Set<string>();
    for (const file of sampleFiles()) {
      const test = contentTestSchema.parse(JSON.parse(readFileSync(file, "utf8")));
      if (test.skill === "reading") test.passages.forEach((p) => p.groups.forEach((g) => types.add(g.type)));
      if (test.skill === "listening") test.parts.forEach((p) => p.groups.forEach((g) => types.add(g.type)));
    }
    expect(types.size).toBe(18);
  });
});

describe("contentTestSchema rules", () => {
  const reading = () => structuredClone(readSample("reading-sample-1.json")) as ReadingTestContent;

  it("fills defaults", () => {
    const raw = reading() as Partial<ReadingTestContent>;
    delete raw.durationMin;
    delete raw.published;
    const test = readingTestSchema.parse(raw);
    expect(test.durationMin).toBe(60);
    expect(test.published).toBe(true);
  });

  it("requires a slug id", () => {
    expect(issues({ ...reading(), id: "Reading Test 1" })[0]).toMatch(/^id:/);
  });

  it("accepts a short Reading test of 1 passage but not more than 3", () => {
    const short = reading();
    short.passages = short.passages.slice(0, 1);
    expect(issues(short)).toEqual([]);
    const long = reading();
    long.passages = [...long.passages, long.passages[0]];
    expect(issues(long).some((i) => i.startsWith("passages:"))).toBe(true);
  });

  it("requires questions numbered 1, 2, 3… across the test", () => {
    const test = reading();
    test.passages[1].groups[0].questions[0].number = 9;
    expect(issues(test).join()).toMatch(/numbered 1, 2, 3/);
  });

  it("rejects a TFNG answer that is not TRUE/FALSE/NOT GIVEN", () => {
    const test = reading();
    test.passages[0].groups[0].questions[0].answers = ["T"];
    expect(issues(test).join()).toMatch(/"T" is not one of the options/);
  });

  it("requires a word limit for typed answers", () => {
    const test = reading();
    delete test.passages[0].groups[1].wordLimit;
    expect(issues(test).join()).toMatch(/word limit/);
  });

  it("accepts a one-part Listening exercise but not more than 4 parts", () => {
    const test = readSample("listening-sample-1.json") as { parts: { groups: { questions: { number: number }[] }[] }[] };
    const exercise = { ...test, parts: test.parts.slice(0, 1) };
    expect(contentTestSchema.safeParse(exercise).success).toBe(true);
    const tooMany = { ...test, parts: [...test.parts, test.parts[3]] };
    expect(contentTestSchema.safeParse(tooMany).success).toBe(false);
  });

  it("rejects an accepted answer that breaks its own word limit", () => {
    const test = reading();
    const group = test.passages[0].groups[1];
    group.questions[0].answers = [...group.questions[0].answers, "far too many words for this"];
    expect(issues(test).join()).toMatch(/longer than the word limit/);
  });

  it("requires an image for labelling groups", () => {
    const test = reading();
    delete test.passages[2].groups[0].image;
    expect(issues(test).join()).toMatch(/need an image/);
  });

  it("rejects media paths that leave the test folder", () => {
    const test = reading();
    test.passages[2].groups[0].image = "../secret.png";
    expect(issues(test).join()).toMatch(/outside the test folder/);
  });

  it("requires a chart image for Academic Writing Task 1", () => {
    const writing = structuredClone(readSample("writing-sample-1.json")) as { task1: { image?: string } };
    delete writing.task1.image;
    expect(issues(writing).join()).toMatch(/chart image/);
  });

  it("checks mcq_multiple groups list the same answer set on every question", () => {
    const test = structuredClone(readSample("reading-sample-2.json")) as ReadingTestContent;
    const group = test.passages[2].groups[1];
    group.questions[1].answers = ["A", "B"];
    expect(issues(test).join()).toMatch(/same full set/);
  });
});

describe("helpers", () => {
  it("lists media paths per skill", () => {
    const listening = contentTestSchema.parse(readSample("listening-sample-1.json"));
    expect(mediaPathsOf(listening)).toContain("media/sample-1-part-1.wav");
    expect(mediaPathsOf(listening)).toContain("media/park-map.svg");
    expect(mediaPathsOf(contentTestSchema.parse(readSample("speaking-sample-1.json")))).toEqual([]);
  });

  it("counts questions", () => {
    expect(questionCount(readingTestSchema.parse(readSample("reading-sample-1.json")))).toBe(15);
  });

  it("works out how each group is answered", () => {
    expect(answerModeFor("tfng", false)).toBe("choice");
    expect(answerModeFor("mcq_multiple", true)).toBe("multi_choice");
    expect(answerModeFor("sentence_completion", false)).toBe("text");
    expect(answerModeFor("map_labelling", true)).toBe("choice");
    expect(answerModeFor("diagram_labelling", false)).toBe("text");
  });
});
