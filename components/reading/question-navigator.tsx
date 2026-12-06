"use client";

import { cn } from "cn";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

export type NavigatorPart = { label: string; numbers: number[] };

type Props = {
  t: Dictionary["test"];
  parts: NavigatorPart[];
  currentPart: number;
  answered: Set<number>;
  flags: number[];
  onSelectPart: (index: number) => void;
  onGoTo: (number: number) => void;
};

/** Bottom bar: one button per part, and numbered buttons for the current part. */
export function QuestionNavigator({ t, parts, currentPart, answered, flags, onSelectPart, onGoTo }: Props) {
  return (
    <nav aria-label={t.navigator} className="flex flex-col gap-2 border-t bg-background px-3 py-2">
      <div className="flex gap-2 overflow-x-auto">
        {parts.map((part, index) => {
          const done = part.numbers.filter((n) => answered.has(n)).length;
          return (
            <button
              key={part.label}
              type="button"
              aria-current={index === currentPart ? "true" : undefined}
              onClick={() => onSelectPart(index)}
              className={cn(
                "min-h-11 shrink-0 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                index === currentPart ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              <span className="font-medium">{part.label}</span>{" "}
              <span className="tabular-nums opacity-80">
                {format(t.answeredCount, { answered: done, total: part.numbers.length })}
              </span>
            </button>
          );
        })}
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {parts[currentPart]?.numbers.map((n) => {
          const isAnswered = answered.has(n);
          const isFlagged = flags.includes(n);
          const status = [isAnswered && t.navAnswered, isFlagged && t.navFlagged].filter(Boolean).join(", ");
          return (
            <li key={n}>
              <button
                type="button"
                onClick={() => onGoTo(n)}
                aria-label={status ? `${format(t.navQuestion, { n })}, ${status}` : format(t.navQuestion, { n })}
                className={cn(
                  "relative size-11 rounded-md border text-sm font-medium tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  isAnswered ? "border-primary bg-primary/15" : "hover:bg-muted",
                  isFlagged && "ring-2 ring-amber-500",
                )}
              >
                {n}
                {isFlagged && <span aria-hidden className="absolute top-0.5 right-0.5 size-2 rounded-full bg-amber-500" />}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
