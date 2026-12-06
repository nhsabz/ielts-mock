import { shortDate, shortWeekday } from "@/lib/dates/format-date";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import type { Language } from "@/lib/profile/schema";
import type { DayMinutes } from "@/lib/reports/summary";

type Props = { t: Dictionary; total: number; byDay: DayMinutes[]; language: Language };

/** Minutes practised per day for the last 7 days, as small bars. */
export function PracticeChart({ t, total, byDay, language }: Props) {
  const p = t.progress;
  const max = Math.max(30, ...byDay.map((d) => d.minutes));
  return (
    <section aria-labelledby="practice-heading" className="flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="practice-heading" className="text-sm font-medium text-muted-foreground">
          {p.practice}
        </h2>
        <p className="text-2xl font-bold tabular-nums" data-testid="practice-minutes">
          {format(p.minutes, { n: total })}
        </p>
      </div>
      <ol className="flex h-24 items-end gap-1.5">
        {byDay.map((day, i) => (
          <li key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="sr-only">{format(p.minutesOn, { n: day.minutes, date: shortDate(`${day.date}T06:00:00Z`, language) })}</span>
            <span
              aria-hidden="true"
              className={`w-full rounded-t-md ${i === byDay.length - 1 ? "bg-primary" : "bg-primary/40"}`}
              style={{ height: `${Math.max(4, (day.minutes / max) * 100)}%`, opacity: day.minutes === 0 ? 0.35 : 1 }}
            />
            <span aria-hidden="true" className="text-[0.65rem] text-muted-foreground">
              {shortWeekday(day.date, language)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
