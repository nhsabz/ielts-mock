import type { ProviderConfig } from "@/lib/grading/config";
import { studyPlanMessages } from "@/lib/grading/prompts/study-plan";
import { runWithFallback, type FallbackResult, type FetchLike } from "@/lib/grading/providers";
import { tasksFromReply } from "./build";
import { studyPlanReplySchema, type NewTask, type PlanInputs, type StoredPlan } from "./schema";

export type GeneratedPlan = { plan: StoredPlan; tasks: NewTask[] };

/** Strips a ```json fence some models add despite being asked not to. */
function jsonText(text: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  return (fenced?.[1] ?? text).trim();
}

/** Parses and checks a reply: valid JSON, the right shape, and at least one dated task. */
export function parsePlanReply(text: string, inputs: PlanInputs): { ok: true; value: GeneratedPlan } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(jsonText(text));
  } catch {
    return { ok: false, error: "reply is not valid JSON" };
  }
  const parsed = studyPlanReplySchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  }
  const tasks = tasksFromReply(parsed.data, inputs);
  if (tasks.length === 0) return { ok: false, error: "the plan has no daily tasks" };
  const { summary, summaryBn, weeks } = parsed.data;
  return { ok: true, value: { plan: { summary, summaryBn, weeks: weeks.slice(0, inputs.weeks) }, tasks } };
}

/** Writes a plan with the provider chain (fallback on 429, 5xx, timeouts and invalid replies). */
export function generatePlan(
  inputs: PlanInputs,
  chain: ProviderConfig[],
  options: { fetchImpl?: FetchLike; log?: (line: string) => void } = {},
): Promise<FallbackResult<GeneratedPlan>> {
  return runWithFallback({
    chain,
    messages: studyPlanMessages(inputs),
    parse: (text) => parsePlanReply(text, inputs),
    ...options,
  });
}
