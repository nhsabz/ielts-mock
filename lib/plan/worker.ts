import "server-only";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { loadOwnKey } from "@/lib/db/api-keys";
import {
  claimPlan,
  completePlan,
  failPlan,
  listPlansToSweep,
  type PlanStatus,
} from "@/lib/db/study-plan";
import { MAX_AUTO_TRIES, STUCK_AFTER_MS, chainFor, mockChain } from "@/lib/grading/config";
import { generatePlan } from "./generate";

/**
 * Writes one study plan with the AI chain. Runs after the response is sent
 * (Next.js after()) and from the scheduled sweep, never inside the request.
 */
export async function runPlanJob(planId: string, from: PlanStatus[] = ["queued"]): Promise<"done" | "failed" | "skipped"> {
  const claimed = await claimPlan(planId, from);
  if (!claimed) return "skipped";
  try {
    const chain = isMockAuthEnabled() ? mockChain() : chainFor(await loadOwnKey(claimed.userId));
    if (chain.length === 0) {
      await failPlan(claimed, "No AI provider is configured (set GEMINI_API_KEY, ZAI_API_KEY or OPENROUTER_API_KEY).", null);
      return "failed";
    }
    const result = await generatePlan(claimed.inputs, chain, { log: (line) => console.info(line.replace("grading:", "study plan:")) });
    if (!result.ok) {
      const last = result.attempts.at(-1);
      await failPlan(claimed, result.attempts.map((a) => `${a.provider}: ${a.error}`).join(" | "), last?.provider ?? null);
      return "failed";
    }
    // Which provider wrote each plan is logged, like grading.
    console.info(`study plan: ${claimed.id} written by ${result.provider} (${result.model})`);
    await completePlan(claimed, { ...result.value, provider: result.provider, model: result.model });
    return "done";
  } catch (error) {
    await failPlan(claimed, (error as Error).message, null).catch(() => {});
    return "failed";
  }
}

/** Scheduled sweep: runs queued plans, stuck ones and failed ones with tries left. */
export async function sweepStudyPlans(limit = 2): Promise<{ plansDone: number; plansFailed: number }> {
  const due = await listPlansToSweep(new Date(Date.now() - STUCK_AFTER_MS), MAX_AUTO_TRIES, limit);
  let plansDone = 0;
  let plansFailed = 0;
  for (const plan of due) {
    const outcome = await runPlanJob(plan.id, [plan.status]);
    if (outcome === "done") plansDone += 1;
    if (outcome === "failed") plansFailed += 1;
  }
  return { plansDone, plansFailed };
}
