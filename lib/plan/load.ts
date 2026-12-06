import "server-only";
import type { AuthUser } from "@/lib/auth/session";
import { listSubmittedAttempts } from "@/lib/db/attempts";
import { listTasks, type StudyPlan } from "@/lib/db/study-plan";
import type { TaskListLabels } from "@/components/plan/task-list";
import type { Dictionary } from "@/lib/i18n";
import { PLAN_DAYS } from "./schema";
import { shiftDate, testsFinishedSince, toTaskView, type TaskView } from "./tasks";

/** A ready plan's tasks between two dates, with done state (ticked, or the linked test finished). */
export async function loadTaskViews(user: AuthUser, plan: StudyPlan, from: string, to: string): Promise<TaskView[]> {
  const [tasks, attempts] = await Promise.all([listTasks(user, plan.id, from, to), listSubmittedAttempts(user)]);
  const finished = testsFinishedSince(attempts, plan.createdAt);
  return tasks.map((task) => toTaskView(task, finished));
}

/** Every day of a plan. */
export function planRange(plan: StudyPlan): { from: string; to: string } {
  return { from: plan.startDate, to: shiftDate(plan.startDate, PLAN_DAYS - 1) };
}

export function taskLabels(t: Dictionary): TaskListLabels {
  return {
    minutes: t.plan.minutes,
    markDone: t.plan.markDone,
    open: t.plan.open,
    skills: {
      reading: t.skills.reading.name,
      listening: t.skills.listening.name,
      writing: t.skills.writing.name,
      speaking: t.skills.speaking.name,
      grammar: t.plan.skillNames.grammar,
      vocabulary: t.plan.skillNames.vocabulary,
    },
  };
}
