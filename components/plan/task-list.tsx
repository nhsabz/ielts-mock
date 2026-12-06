"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toggleTask } from "@/app/plan/actions";
import { buttonVariants } from "@/components/ui/button";
import type { TaskView } from "@/lib/plan/tasks";

export type TaskListLabels = {
  minutes: string;
  markDone: string;
  open: string;
  skills: Record<TaskView["skill"], string>;
};

type Props = {
  tasks: TaskView[];
  language: "en" | "bn";
  labels: TaskListLabels;
};

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Daily tasks with a tick box each. Ticking saves at once; the page refreshes behind it. */
export function TaskList({ tasks, language, labels }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setDone] = useOptimistic(tasks, (current, change: { id: string; done: boolean }) =>
    current.map((t) => (t.id === change.id ? { ...t, done: change.done } : t)),
  );

  function toggle(task: TaskView, done: boolean) {
    startTransition(async () => {
      setDone({ id: task.id, done });
      await toggleTask({ taskId: task.id, done });
      router.refresh();
    });
  }

  return (
    <ul className="flex flex-col gap-2" aria-busy={pending}>
      {optimistic.map((task) => {
        const title = language === "bn" ? task.titleBn : task.title;
        return (
          <li key={task.id} className="flex items-center gap-3 rounded-xl border bg-card p-3" data-testid="study-task">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={task.done}
              onChange={(e) => toggle(task, e.target.checked)}
              aria-label={fill(labels.markDone, { title })}
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`text-sm font-medium ${task.done ? "text-muted-foreground line-through" : ""}`} lang={language}>
                {title}
              </span>
              <span className="text-xs text-muted-foreground">
                {labels.skills[task.skill]} · {fill(labels.minutes, { n: task.minutes })}
              </span>
            </span>
            {task.href && !task.done && (
              <Link href={task.href} className={buttonVariants({ variant: "outline", size: "sm" })} aria-label={`${labels.open}: ${title}`}>
                {labels.open}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
