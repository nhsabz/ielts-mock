import "server-only";
import type { AuthUser } from "@/lib/auth/session";
import { listSubmittedAttempts } from "@/lib/db/attempts";
import { getPlans, listTasks } from "@/lib/db/study-plan";
import { testsFinishedSince, toTaskView } from "@/lib/plan/tasks";
import type { Profile } from "@/lib/profile/schema";
import { homeDate } from "@/lib/reports/summary";
import { buildTutorContext } from "./context";

/** Gathers the student's results and study plan and turns them into the tutor's context text. */
export async function loadTutorContext(user: AuthUser, profile: Profile, now: number): Promise<string> {
  const [attempts, { ready }] = await Promise.all([listSubmittedAttempts(user, 200), getPlans(user)]);
  const today = homeDate(now);
  const tasks = ready?.plan ? await listTasks(user, ready.id, today, today) : [];
  const finished = ready ? testsFinishedSince(attempts, ready.createdAt) : new Set<string>();
  return buildTutorContext({
    profile,
    attempts,
    plan: ready?.plan ? { plan: ready.plan, startDate: ready.startDate } : null,
    todaysTasks: tasks.map((task) => {
      const view = toTaskView(task, finished);
      return { title: view.title, done: view.done };
    }),
    now,
  });
}
