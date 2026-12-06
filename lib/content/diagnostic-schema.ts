import { z } from "zod";

/**
 * A diagnostic set: the questions for the ~20-minute placement test.
 * Grammar/vocabulary questions are marked on the server; the Reading and
 * Listening sections are short tests from the library (by id); Writing and
 * Speaking are one Task 2 question and one cue card.
 *
 * Files live in a "diagnostic" folder next to the tests and carry
 * "kind": "diagnostic" so the importer can tell them apart.
 */

export const GRAMMAR_AREAS = ["grammar", "vocabulary"] as const;
export type GrammarArea = (typeof GRAMMAR_AREAS)[number];

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes, e.g. diagnostic-sample");

const grammarQuestion = z
  .object({
    number: z.number().int().min(1).max(20),
    area: z.enum(GRAMMAR_AREAS),
    text: z.string().min(1).max(500),
    options: z
      .array(z.object({ key: z.string().regex(/^[A-D]$/), text: z.string().min(1).max(200) }))
      .min(3)
      .max(4),
    answer: z.string().regex(/^[A-D]$/),
    /** Why the answer is right, shown after submitting. */
    explanation: z.string().min(1).max(500),
  })
  .refine((q) => q.options.some((o) => o.key === q.answer), "The answer must be one of the options");

export const diagnosticSetSchema = z
  .object({
    kind: z.literal("diagnostic"),
    id: slug,
    title: z.string().min(1).max(120),
    source: z.string().min(1),
    published: z.boolean().default(true),
    grammar: z.array(grammarQuestion).min(5).max(20),
    reading: z.object({ testId: slug }),
    listening: z.object({ testId: slug }),
    writing: z.object({ prompt: z.string().min(20).max(2000), minutes: z.number().int().min(5).max(40).default(10) }),
    speaking: z.object({
      topic: z.string().min(10).max(300),
      bullets: z.array(z.string().min(1).max(200)).min(2).max(5),
      finalLine: z.string().min(1).max(300),
    }),
  })
  .superRefine((set, ctx) => {
    set.grammar.forEach((q, i) => {
      if (q.number !== i + 1) {
        ctx.addIssue({ code: "custom", path: ["grammar", i, "number"], message: "Grammar questions must be numbered 1, 2, 3… in order" });
      }
    });
  });

export type DiagnosticSet = z.output<typeof diagnosticSetSchema>;
export type GrammarQuestion = DiagnosticSet["grammar"][number];

/** True when a content file is a diagnostic set rather than a test. */
export function isDiagnosticJson(json: unknown): boolean {
  return typeof json === "object" && json !== null && (json as { kind?: unknown }).kind === "diagnostic";
}
