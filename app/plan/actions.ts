"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { getLatestDiagnostic } from "@/lib/db/diagnostic";
import { countPlansToday, createPlan, getPlans, setTaskDone } from "@/lib/db/study-plan";
import { dailyPlanLimit } from "@/lib/grading/config";
import { gatherPlanInputs } from "@/lib/plan/gather";
import { runPlanJob } from "@/lib/plan/worker";

/** Writes the plan after the response is sent; the scheduled sweep catches anything this misses. */
function writeInBackground(planId: string): void {
  after(async () => {
    try {
      await runPlanJob(planId);
    } catch (error) {
      console.error("study plan: worker failed", (error as Error).message);
    }
  });
}

/** Asks for a new study plan (from the latest diagnostic, if any) and opens the plan page. */
export async function createStudyPlan(): Promise<void> {
  const { user, profile } = await requireUser();
  const { latest } = await getPlans(user);
  // One plan at a time: a second click while it's being written does nothing.
  if (latest && (latest.status === "queued" || latest.status === "running")) redirect("/plan");
  if ((await countPlansToday(user)) >= dailyPlanLimit()) redirect("/plan?limit=1");

  const diagnostic = await getLatestDiagnostic(user);
  const finished = diagnostic?.completedAt ? diagnostic : null;
  const inputs = await gatherPlanInputs(user, profile, finished, Date.now());
  const planId = await createPlan(user, { diagnosticId: finished?.id ?? null, inputs });
  writeInBackground(planId);
  redirect("/plan");
}

const toggleSchema = z.object({ taskId: z.uuid(), done: z.boolean() });

export type ToggleTaskResult = { ok: boolean };

/** Ticks a daily task on or off. */
export async function toggleTask(input: unknown): Promise<ToggleTaskResult> {
  const { user } = await requireUser();
  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    return { ok: await setTaskDone(user, parsed.data.taskId, parsed.data.done) };
  } catch {
    return { ok: false };
  }
}
