import { z } from "zod";
import { roundBand } from "./bands";
import { bandSchema, extractJson } from "./schema";

export const SPEAKING_CRITERIA = ["fluencyCoherence", "lexicalResource", "grammaticalRange", "pronunciation"] as const;
export type SpeakingCriterion = (typeof SPEAKING_CRITERIA)[number];

const criterionSchema = z.object({
  /** Exact words from the transcript that justify the band, given before it. */
  evidence: z.array(z.string().min(1).max(400)).min(1).max(6),
  band: bandSchema,
  comment: z.string().min(1).max(1200),
});

/** One answer's transcript; id matches the answer label in the prompt, e.g. "p1-0". */
const transcriptSchema = z.object({
  id: z.string().regex(/^p[123]-\d{1,2}$/),
  text: z.string().max(8000),
});

/** What the model must return for one Speaking test. Every reply is parsed with this. */
export const speakingGradeSchema = z.object({
  transcripts: z.array(transcriptSchema).max(20),
  criteria: z.object({
    fluencyCoherence: criterionSchema,
    lexicalResource: criterionSchema,
    grammaticalRange: criterionSchema,
    /** Null when the model only had a transcript and could not hear the speaker. */
    pronunciation: criterionSchema.nullable(),
  }),
  overallBand: bandSchema,
  errors: z
    .array(
      z.object({
        answerId: transcriptSchema.shape.id,
        quote: z.string().min(1).max(300),
        correction: z.string().max(300),
        reason: z.string().min(1).max(500),
        criterion: z.enum(SPEAKING_CRITERIA),
      }),
    )
    .max(30),
  betterPhrasings: z
    .array(
      z.object({
        original: z.string().min(1).max(300),
        better: z.string().min(1).max(300),
        why: z.string().min(1).max(500),
      }),
    )
    .max(10),
  topFixes: z
    .array(
      z.object({
        title: z.string().min(1).max(160),
        explanation: z.string().min(1).max(800),
        explanationBn: z.string().min(1).max(1200),
      }),
    )
    .length(3),
  summary: z.string().min(1).max(1200),
});

export type SpeakingGrade = z.infer<typeof speakingGradeSchema>;

export type SpeakingParseResult = { ok: true; grade: SpeakingGrade } | { ok: false; error: string };

/**
 * Parses a model reply. With `needsPronunciation`, a reply that skips
 * pronunciation is rejected (the model heard the audio, so it must assess it).
 */
export function parseSpeakingGrade(text: string, needsPronunciation: boolean): SpeakingParseResult {
  let value: unknown;
  try {
    value = extractJson(text);
  } catch (error) {
    return { ok: false, error: `Invalid JSON: ${(error as Error).message}` };
  }
  const parsed = speakingGradeSchema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Schema mismatch at ${issue?.path.join(".") || "root"}: ${issue?.message ?? "invalid"}` };
  }
  if (needsPronunciation && parsed.data.criteria.pronunciation === null) {
    return { ok: false, error: "Schema mismatch at criteria.pronunciation: missing for an audio grade" };
  }
  return { ok: true, grade: parsed.data };
}

/** The Speaking band: assessed criteria averaged and rounded the official way. The model's own overall band is ignored. */
export function speakingBand(grade: Pick<SpeakingGrade, "criteria">): number {
  const bands = SPEAKING_CRITERIA.map((c) => grade.criteria[c]?.band).filter((b): b is number => typeof b === "number");
  return roundBand(bands.reduce((sum, b) => sum + b, 0) / bands.length);
}
