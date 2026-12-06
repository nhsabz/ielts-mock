import type { Attempt } from "@/lib/attempts/types";
import type { StudyTask } from "@/lib/db/study-plan";
import { SKILLS, type Skill } from "@/lib/skills";

/** Earlier undone tasks shown under "From earlier", at most this many days back. */
export const OVERDUE_DAYS = 7;

export type TaskView = StudyTask & { done: boolean; href: string | null };

/** Where a task's "Open" button goes. */
export function taskHref(task: Pick<StudyTask, "kind" | "skill" | "testId" | "lessonId">): string | null {
  if (task.kind === "test" && task.testId) return `/${task.skill}/${task.testId}/start`;
  if (task.kind === "lesson" && task.lessonId) return `/study/${task.lessonId}`;
  if ((SKILLS as readonly string[]).includes(task.skill)) return `/${task.skill as Skill}`;
  return "/study";
}

/**
 * Tests the student finished after the plan was made. A task linked to one of
 * them counts as done, so students don't have to tick tests by hand.
 */
export function testsFinishedSince(attempts: Attempt[], sinceIso: string): Set<string> {
  return new Set(attempts.flatMap((a) => (a.testId && a.submittedAt && a.submittedAt >= sinceIso ? [a.testId] : [])));
}

export function toTaskView(task: StudyTask, finishedTests: ReadonlySet<string>): TaskView {
  const done = task.doneAt !== null || (task.testId !== null && finishedTests.has(task.testId));
  return { ...task, done, href: taskHref(task) };
}

export function shiftDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today's tasks plus undone tasks from the last week. */
export function todaysTasks(tasks: TaskView[], today: string): { today: TaskView[]; overdue: TaskView[] } {
  const earliest = shiftDate(today, -OVERDUE_DAYS);
  return {
    today: tasks.filter((t) => t.dueDate === today),
    overdue: tasks.filter((t) => t.dueDate < today && t.dueDate >= earliest && !t.done),
  };
}

/** Tasks grouped by date, in order. */
export function tasksByDay(tasks: TaskView[]): { date: string; tasks: TaskView[] }[] {
  const days = new Map<string, TaskView[]>();
  for (const task of tasks) days.set(task.dueDate, [...(days.get(task.dueDate) ?? []), task]);
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, list]) => ({ date, tasks: list }));
}
