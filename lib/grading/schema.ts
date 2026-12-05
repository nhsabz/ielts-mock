import { z } from "zod";

export const CRITERIA = ["taskResponse", "coherenceCohesion", "lexicalResource", "grammaticalRange"] as const;
export type Criterion = (typeof CRITERIA)[number];

/** A band from 0 to 9 in steps of 0.5. Models sometimes send "6.5"; that is accepted. */
export const bandSchema = z.coerce
  .number()
  .min(0)
  .max(9)
  .refine((n) => Number.isInteger(n * 2), "Bands go up in steps of 0.5");

const criterionResultSchema = z.object({
  /** Quotes from the essay that justify the band. Given before the band, as the prompt asks. */
  evidence: z.array(z.string().min(1).max(400)).min(1).max(6),
  band: bandSchema,
  comment: z.string().min(1).max(1200),
});

const errorSchema = z.object({
  quote: z.string().min(1).max(300),
  correction: z.string().max(300),
  reason: z.string().min(1).max(500),
  criterion: z.enum(CRITERIA),
});

const fixSchema = z.object({
  title: z.string().min(1).max(160),
  explanation: z.string().min(1).max(800),
  explanationBn: z.string().min(1).max(1200),
});

/** What the model must return for one essay. Every response is parsed with this. */
export const writingGradeSchema = z.object({
  criteria: z.object({
    taskResponse: criterionResultSchema,
    coherenceCohesion: criterionResultSchema,
    lexicalResource: criterionResultSchema,
    grammaticalRange: criterionResultSchema,
  }),
  overallBand: bandSchema,
  errors: z.array(errorSchema).max(30),
  topFixes: z.array(fixSchema).length(3),
  summary: z.string().min(1).max(1200),
});

export type WritingGrade = z.infer<typeof writingGradeSchema>;

/** Takes the JSON object out of a model reply, tolerating ```json fences and text around it. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = (fenced?.[1] ?? text).trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new SyntaxError("No JSON object in the reply");
  return JSON.parse(body.slice(start, end + 1));
}

export type ParseResult = { ok: true; grade: WritingGrade } | { ok: false; error: string };

export function parseWritingGrade(text: string): ParseResult {
  let value: unknown;
  try {
    value = extractJson(text);
  } catch (error) {
    return { ok: false, error: `Invalid JSON: ${(error as Error).message}` };
  }
  const parsed = writingGradeSchema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Schema mismatch at ${issue?.path.join(".") || "root"}: ${issue?.message ?? "invalid"}` };
  }
  return { ok: true, grade: parsed.data };
}
