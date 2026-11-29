import "server-only";
import type { Attempt } from "@/lib/attempts/types";
import { getWritingTest } from "@/lib/db/content";
import { imageUrlFor } from "@/lib/db/uploads";

export const MIN_WORDS = { 1: 150, 2: 250 } as const;

export type WritingTask = {
  taskNo: 1 | 2;
  prompt: string;
  imageUrl?: string;
  imagePath?: string;
  minWords: number;
};

/** The task(s) of a Writing attempt: both tasks of a test, or the student's own question. */
export async function writingTasksFor(attempt: Attempt): Promise<{ title: string | null; tasks: WritingTask[] } | null> {
  if (attempt.skill !== "writing") return null;

  if (attempt.mode === "custom") {
    const custom = attempt.state.custom;
    if (!custom) return null;
    return {
      title: null,
      tasks: [
        {
          taskNo: custom.taskNo,
          prompt: custom.prompt,
          imagePath: custom.imagePath,
          imageUrl: await imageUrlFor(custom.imagePath),
          minWords: MIN_WORDS[custom.taskNo],
        },
      ],
    };
  }

  const test = attempt.testId ? await getWritingTest(attempt.testId) : null;
  if (!test) return null;
  return {
    title: test.title,
    tasks: [
      { taskNo: 1, ...test.task1 },
      { taskNo: 2, ...test.task2 },
    ],
  };
}
