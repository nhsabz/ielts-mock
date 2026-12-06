import { z } from "zod";
import { bandSchema } from "../grading/schema.ts";

/**
 * One essay with a known examiner band, for measuring grading accuracy.
 * Real examiner-marked essays are third-party content: keep them in the
 * git-ignored eval/essays/ folder. Only original samples are committed.
 */
export const evalEssaySchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase letters, numbers and dashes"),
    /** Where the essay and its band came from. */
    source: z.string().trim().min(1).max(500),
    taskNo: z.union([z.literal(1), z.literal(2)]),
    testType: z.enum(["academic", "general"]),
    prompt: z.string().trim().min(10).max(4000),
    /** For Academic Task 1: the chart described in words (the eval sends no images). */
    imageDescription: z.string().trim().min(10).max(4000).optional(),
    essay: z.string().trim().min(20).max(12000),
    /** The examiner's band for this task. */
    examinerBand: bandSchema,
    /** The examiner's band per criterion, when known. */
    examinerCriteria: z
      .object({
        taskResponse: bandSchema,
        coherenceCohesion: bandSchema,
        lexicalResource: bandSchema,
        grammaticalRange: bandSchema,
      })
      .optional(),
  })
  .refine((e) => !(e.taskNo === 1 && e.testType === "academic") || e.imageDescription !== undefined, {
    message: "Academic Task 1 essays need an imageDescription of the chart",
    path: ["imageDescription"],
  });

export type EvalEssay = z.infer<typeof evalEssaySchema>;
