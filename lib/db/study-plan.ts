import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import {
  TASK_KINDS,
  TASK_SKILLS,
  planInputsSchema,
  storedPlanSchema,
  type NewTask,
  type PlanInputs,
  type StoredPlan,
  type TaskKind,
  type TaskSkill,
} from "@/lib/plan/schema";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

/**
 * Study plans and their daily tasks. Read with the user's session (row-level
 * security); written with the service role, always scoped to the user.
 */

export const PLAN_STATUSES = ["queued", "running", "ready", "failed"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export type StudyPlan = {
  id: string;
  userId: string;
  diagnosticId: string | null;
  status: PlanStatus;
  tries: number;
  plan: StoredPlan | null;
  startDate: string;
  provider: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};

export type StudyTask = {
  id: string;
  planId: string;
  dueDate: string;
  position: number;
  title: string;
  titleBn: string;
  skill: TaskSkill;
  kind: TaskKind;
  testId: string | null;
  lessonId: string | null;
  minutes: number;
  doneAt: string | null;
};

const PLAN_COLUMNS = "id, user_id, diagnostic_id, status, tries, plan, start_date, provider, created_at, started_at, finished_at";
const TASK_COLUMNS = "id, plan_id, due_date, position, title, title_bn, skill, kind, test_id, lesson_id, minutes, done_at";

const planRowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  diagnostic_id: z.string().nullable(),
  status: z.enum(PLAN_STATUSES),
  tries: z.number(),
  plan: storedPlanSchema.nullable().catch(null),
  start_date: z.string(),
  provider: z.string().nullable(),
  created_at: z.string(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
});

const taskRowSchema = z.object({
  id: z.string(),
  plan_id: z.string(),
  due_date: z.string(),
  position: z.number(),
  title: z.string(),
  title_bn: z.string(),
  skill: z.enum(TASK_SKILLS),
  kind: z.enum(TASK_KINDS),
  test_id: z.string().nullable(),
  lesson_id: z.string().nullable(),
  minutes: z.number(),
  done_at: z.string().nullable(),
});

function toPlan(row: z.infer<typeof planRowSchema>): StudyPlan {
  return {
    id: row.id,
    userId: row.user_id,
    diagnosticId: row.diagnostic_id,
    status: row.status,
    tries: row.tries,
    plan: row.plan,
    startDate: row.start_date,
    provider: row.provider,
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

function toTask(row: z.infer<typeof taskRowSchema>): StudyTask {
  return {
    id: row.id,
    planId: row.plan_id,
    dueDate: row.due_date,
    position: row.position,
    title: row.title,
    titleBn: row.title_bn,
    skill: row.skill,
    kind: row.kind,
    testId: row.test_id,
    lessonId: row.lesson_id,
    minutes: row.minutes,
    doneAt: row.done_at,
  };
}

// ---- Mock store (Playwright) ----
type MockPlan = StudyPlan & { inputs: PlanInputs };
const globalStore = globalThis as typeof globalThis & {
  __mockPlans?: Map<string, MockPlan>;
  __mockTasks?: Map<string, StudyTask & { userId: string }>;
};
function mockPlans(): Map<string, MockPlan> {
  globalStore.__mockPlans ??= new Map();
  return globalStore.__mockPlans;
}
function mockTasks(): Map<string, StudyTask & { userId: string }> {
  globalStore.__mockTasks ??= new Map();
  return globalStore.__mockTasks;
}
function newestFirst(a: { createdAt: string }, b: { createdAt: string }): number {
  return b.createdAt.localeCompare(a.createdAt);
}

// ---- Reads ----

/** The user's newest plan of any status, and the newest ready one (often the same). */
export async function getPlans(user: AuthUser): Promise<{ latest: StudyPlan | null; ready: StudyPlan | null }> {
  let plans: StudyPlan[];
  if (isMockAuthEnabled()) {
    plans = [...mockPlans().values()].filter((p) => p.userId === user.id).sort(newestFirst);
  } else {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("study_plans")
      .select(PLAN_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw new Error(`Could not load study plans: ${error.message}`);
    plans = z.array(planRowSchema).parse(data).map(toPlan);
  }
  return { latest: plans[0] ?? null, ready: plans.find((p) => p.status === "ready") ?? null };
}

/** A plan's tasks between two dates (inclusive), in order. */
export async function listTasks(user: AuthUser, planId: string, from: string, to: string): Promise<StudyTask[]> {
  const order = (a: StudyTask, b: StudyTask) => a.dueDate.localeCompare(b.dueDate) || a.position - b.position;
  if (isMockAuthEnabled()) {
    return [...mockTasks().values()]
      .filter((t) => t.userId === user.id && t.planId === planId && t.dueDate >= from && t.dueDate <= to)
      .sort(order);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("study_tasks")
    .select(TASK_COLUMNS)
    .eq("plan_id", planId)
    .gte("due_date", from)
    .lte("due_date", to)
    .order("due_date")
    .order("position");
  if (error) throw new Error(`Could not load study tasks: ${error.message}`);
  return z.array(taskRowSchema).parse(data).map(toTask);
}

/** Plans the user has asked for since the start of the UTC day. */
export async function countPlansToday(user: AuthUser, now = new Date()): Promise<number> {
  const since = new Date(now);
  since.setUTCHours(0, 0, 0, 0);
  if (isMockAuthEnabled()) {
    return [...mockPlans().values()].filter((p) => p.userId === user.id && p.createdAt >= since.toISOString()).length;
  }
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("study_plans")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since.toISOString());
  if (error) throw new Error(`Could not count study plans: ${error.message}`);
  return count ?? 0;
}

/** When the user ticked off study tasks (for XP, streaks and goals), from every plan. */
export async function listDoneTaskTimes(user: AuthUser): Promise<string[]> {
  if (isMockAuthEnabled()) {
    return [...mockTasks().values()].flatMap((t) => (t.userId === user.id && t.doneAt ? [t.doneAt] : []));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("study_tasks")
    .select("done_at")
    .eq("user_id", user.id)
    .not("done_at", "is", null)
    .limit(5000);
  if (error) throw new Error(`Could not load finished tasks: ${error.message}`);
  return z
    .array(z.object({ done_at: z.string() }))
    .parse(data)
    .map((r) => new Date(r.done_at).toISOString());
}

// ---- Writes ----

export async function createPlan(
  user: AuthUser,
  input: { diagnosticId: string | null; inputs: PlanInputs },
): Promise<string> {
  if (isMockAuthEnabled()) {
    const id = randomUUID();
    mockPlans().set(id, {
      id,
      userId: user.id,
      diagnosticId: input.diagnosticId,
      status: "queued",
      tries: 0,
      plan: null,
      startDate: input.inputs.startDate,
      provider: null,
      createdAt: new Date().toISOString(),
      startedAt: null,
      finishedAt: null,
      inputs: input.inputs,
    });
    return id;
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("study_plans")
    .insert({
      user_id: user.id,
      diagnostic_id: input.diagnosticId,
      inputs: input.inputs,
      start_date: input.inputs.startDate,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Could not create study plan: ${error.message}`);
  return z.object({ id: z.string() }).parse(data).id;
}

/** Ticks a task on or off. Returns false if it isn't the user's. */
export async function setTaskDone(user: AuthUser, taskId: string, done: boolean): Promise<boolean> {
  const doneAt = done ? new Date().toISOString() : null;
  if (isMockAuthEnabled()) {
    const task = mockTasks().get(taskId);
    if (!task || task.userId !== user.id) return false;
    mockTasks().set(taskId, { ...task, doneAt });
    return true;
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("study_tasks")
    .update({ done_at: doneAt })
    .eq("id", taskId)
    .eq("user_id", user.id)
    .select("id");
  if (error) throw new Error(`Could not update task: ${error.message}`);
  return (data ?? []).length > 0;
}

// ---- Worker (service role) ----

export type ClaimedPlan = { id: string; userId: string; inputs: PlanInputs; tries: number };

/**
 * Marks a queued (or stuck/failed, for the sweep) plan as running and returns
 * it. Returns null when another worker got there first.
 */
export async function claimPlan(planId: string, from: PlanStatus[] = ["queued"]): Promise<ClaimedPlan | null> {
  const startedAt = new Date().toISOString();
  if (isMockAuthEnabled()) {
    const plan = mockPlans().get(planId);
    if (!plan || !from.includes(plan.status)) return null;
    mockPlans().set(planId, { ...plan, status: "running", tries: plan.tries + 1, startedAt });
    return { id: plan.id, userId: plan.userId, inputs: plan.inputs, tries: plan.tries + 1 };
  }
  const admin = createSupabaseAdminClient();
  const { data: current, error: readError } = await admin
    .from("study_plans")
    .select("id, user_id, inputs, tries, status")
    .eq("id", planId)
    .maybeSingle();
  if (readError) throw new Error(`Could not load study plan: ${readError.message}`);
  const row = z
    .object({ id: z.string(), user_id: z.string(), inputs: planInputsSchema, tries: z.number(), status: z.enum(PLAN_STATUSES) })
    .safeParse(current);
  if (!row.success || !from.includes(row.data.status)) return null;

  // Only one worker wins: the update matches the status and tries it read.
  const { data, error } = await admin
    .from("study_plans")
    .update({ status: "running", tries: row.data.tries + 1, started_at: startedAt })
    .eq("id", planId)
    .eq("status", row.data.status)
    .eq("tries", row.data.tries)
    .select("id");
  if (error) throw new Error(`Could not claim study plan: ${error.message}`);
  if ((data ?? []).length === 0) return null;
  return { id: row.data.id, userId: row.data.user_id, inputs: row.data.inputs, tries: row.data.tries + 1 };
}

export async function completePlan(
  claimed: ClaimedPlan,
  result: { plan: StoredPlan; tasks: NewTask[]; provider: string; model: string },
): Promise<void> {
  const finishedAt = new Date().toISOString();
  if (isMockAuthEnabled()) {
    const plan = mockPlans().get(claimed.id);
    if (!plan) return;
    for (const task of result.tasks) {
      const id = randomUUID();
      mockTasks().set(id, { ...task, id, planId: claimed.id, userId: claimed.userId, doneAt: null });
    }
    mockPlans().set(claimed.id, { ...plan, status: "ready", plan: result.plan, provider: result.provider, finishedAt });
    return;
  }
  const admin = createSupabaseAdminClient();
  // A retried plan may have tasks from a run that failed halfway.
  const cleared = await admin.from("study_tasks").delete().eq("plan_id", claimed.id);
  if (cleared.error) throw new Error(`Could not clear study tasks: ${cleared.error.message}`);
  const inserted = await admin.from("study_tasks").insert(
    result.tasks.map((t) => ({
      plan_id: claimed.id,
      user_id: claimed.userId,
      due_date: t.dueDate,
      position: t.position,
      title: t.title,
      title_bn: t.titleBn,
      skill: t.skill,
      kind: t.kind,
      test_id: t.testId,
      lesson_id: t.lessonId,
      minutes: t.minutes,
    })),
  );
  if (inserted.error) throw new Error(`Could not save study tasks: ${inserted.error.message}`);
  const { error } = await admin
    .from("study_plans")
    .update({
      status: "ready",
      plan: result.plan,
      provider: result.provider,
      model: result.model,
      error: null,
      finished_at: finishedAt,
    })
    .eq("id", claimed.id);
  if (error) throw new Error(`Could not save study plan: ${error.message}`);
}

export async function failPlan(claimed: ClaimedPlan, error: string, provider: string | null): Promise<void> {
  const finishedAt = new Date().toISOString();
  const message = error.slice(0, 2000);
  if (isMockAuthEnabled()) {
    const plan = mockPlans().get(claimed.id);
    if (plan) mockPlans().set(claimed.id, { ...plan, status: "failed", provider, finishedAt });
    return;
  }
  const result = await createSupabaseAdminClient()
    .from("study_plans")
    .update({ status: "failed", error: message, provider, finished_at: finishedAt })
    .eq("id", claimed.id);
  if (result.error) throw new Error(`Could not save study plan failure: ${result.error.message}`);
}

/** Plans the sweep should run again: queued, stuck while running, or failed with tries left. */
export async function listPlansToSweep(stuckBefore: Date, maxTries: number, limit: number): Promise<{ id: string; status: PlanStatus }[]> {
  if (isMockAuthEnabled()) {
    return [...mockPlans().values()]
      .filter(
        (p) =>
          p.status === "queued" ||
          (p.status === "running" && (p.startedAt ?? "") < stuckBefore.toISOString()) ||
          (p.status === "failed" && p.tries < maxTries),
      )
      .slice(0, limit)
      .map((p) => ({ id: p.id, status: p.status }));
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("study_plans")
    .select("id, status")
    .or(
      `status.eq.queued,and(status.eq.running,started_at.lt.${stuckBefore.toISOString()}),and(status.eq.failed,tries.lt.${maxTries})`,
    )
    .order("created_at")
    .limit(limit);
  if (error) throw new Error(`Could not load study plans to sweep: ${error.message}`);
  return z.array(z.object({ id: z.string(), status: z.enum(PLAN_STATUSES) })).parse(data);
}
