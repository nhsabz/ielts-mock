import { z } from "zod";
import type { ContentSkill } from "@/lib/content/schema";
import type { ScoreResult } from "@/lib/scoring/types";

export const ATTEMPT_MODES = ["practice", "exam", "custom"] as const;
export type AttemptMode = (typeof ATTEMPT_MODES)[number];

/** Answers sent from the browser: question number -> text or chosen letters, or task -> essay. */
export const answersSchema = z
  .record(
    z.string().regex(/^(?:[1-9]|[1-3]\d|40|task[12])$/),
    z.union([z.string().max(20_000), z.array(z.string().max(10)).max(10)]),
  )
  .refine((value) => Object.keys(value).length <= 42, "Too many answers");

export type AttemptAnswers = z.infer<typeof answersSchema>;

const highlightRange = z.tuple([z.number().int().min(0), z.number().int().min(0)]);

/** UI state worth keeping across reloads. */
export const attemptStateSchema = z.object({
  flags: z.array(z.number().int().min(1).max(40)).max(40).optional(),
  /** Highlights per "passage:paragraph" key, as [start, end) character ranges. */
  highlights: z.record(z.string().regex(/^\d+:\d+$/), z.array(highlightRange).max(200)).optional(),
  notes: z.string().max(5_000).optional(),
  /**
   * Listening exam audio: the part playing (0-3), how far into it, and when
   * the final review ends. Lets a reload carry on instead of replaying.
   */
  listening: z
    .object({
      part: z.number().int().min(0).max(4),
      position: z.number().min(0).max(36_000),
      reviewEndsAt: z.iso.datetime().optional(),
    })
    .optional(),
  /** The student's own cue card, for Speaking "custom cue card" attempts (Part 2 only). */
  speakingCustom: z
    .object({
      topic: z.string().min(10).max(300),
      bullets: z.array(z.string().min(1).max(200)).max(5),
      finalLine: z.string().max(300),
    })
    .optional(),
  /** The student's own question, for Writing "custom question" attempts. */
  custom: z
    .object({
      taskNo: z.union([z.literal(1), z.literal(2)]),
      prompt: z.string().min(1).max(5_000),
      /** "user-uploads/<user id>/<attempt id>/task1.<ext>" */
      imagePath: z.string().max(500).optional(),
    })
    .optional(),
});

export type AttemptState = z.infer<typeof attemptStateSchema>;

export type StoredResult = Omit<ScoreResult, "rawScore" | "totalQuestions" | "band">;

export type Attempt = {
  id: string;
  userId: string;
  skill: ContentSkill;
  testId: string | null;
  mode: AttemptMode;
  timed: boolean;
  durationMin: number | null;
  startedAt: string;
  submittedAt: string | null;
  answers: AttemptAnswers;
  state: AttemptState;
  rawScore: number | null;
  totalQuestions: number | null;
  band: number | null;
  timeSpentSec: number | null;
  result: StoredResult | null;
};

export type NewAttempt = {
  skill: ContentSkill;
  testId: string | null;
  mode: AttemptMode;
  timed: boolean;
  durationMin: number | null;
};

export type AttemptFinal = {
  answers: AttemptAnswers;
  state?: AttemptState;
  rawScore: number | null;
  totalQuestions: number | null;
  band: number | null;
  result: StoredResult | null;
};
