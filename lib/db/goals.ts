import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { DEFAULT_GOALS, type Goals } from "@/lib/progress/goals";
import { createSupabaseServerClient } from "./supabase-server";

/** Daily goals live on the profile row, which users may update themselves (row-level security). */

const globalStore = globalThis as typeof globalThis & { __mockGoals?: Map<string, Goals> };
function mockGoals(): Map<string, Goals> {
  globalStore.__mockGoals ??= new Map();
  return globalStore.__mockGoals;
}

const goalsRowSchema = z.object({ goal_minutes: z.number(), goal_questions: z.number(), goal_tasks: z.number() });

export async function getGoals(user: AuthUser): Promise<Goals> {
  if (isMockAuthEnabled()) return mockGoals().get(user.id) ?? DEFAULT_GOALS;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("goal_minutes, goal_questions, goal_tasks")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load goals: ${error.message}`);
  if (!data) return DEFAULT_GOALS;
  const row = goalsRowSchema.parse(data);
  return { minutes: row.goal_minutes, questions: row.goal_questions, tasks: row.goal_tasks };
}

export async function saveGoals(user: AuthUser, goals: Goals): Promise<boolean> {
  if (isMockAuthEnabled()) {
    mockGoals().set(user.id, goals);
    return true;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({ goal_minutes: goals.minutes, goal_questions: goals.questions, goal_tasks: goals.tasks })
    .eq("user_id", user.id);
  return !error;
}
