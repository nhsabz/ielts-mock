import { z } from "zod";
import { GRAMMAR_AREAS } from "@/lib/content/diagnostic-schema";
import type { Skill } from "@/lib/skills";

const areaScore = z.object({ correct: z.number().int().min(0), total: z.number().int().min(0) });

/** Marked grammar/vocabulary section, stored on the diagnostic. */
export const grammarResultSchema = z.object({
  byArea: z.partialRecord(z.enum(GRAMMAR_AREAS), areaScore),
  questions: z.array(z.object({ number: z.number().int(), answer: z.string().nullable(), correct: z.boolean() })),
});
export type GrammarResult = z.infer<typeof grammarResultSchema>;

export type Diagnostic = {
  id: string;
  userId: string;
  setId: string;
  startedAt: string;
  completedAt: string | null;
  grammar: { answers: Record<string, string>; score: number; total: number; result: GrammarResult } | null;
  /** The attempt that holds each section, once started. */
  attempts: Record<Skill, string | null>;
};

/** The five sections, in the order students take them. */
export const DIAGNOSTIC_SECTIONS = ["grammar", "reading", "listening", "writing", "speaking"] as const;
export type DiagnosticSection = (typeof DIAGNOSTIC_SECTIONS)[number];
