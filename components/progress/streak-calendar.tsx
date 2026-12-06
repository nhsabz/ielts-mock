import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { monthGrid, shiftMonth } from "@/lib/progress/streak";

type Props = {
  t: Dictionary["motivation"];
  language: "en" | "bn";
  month: string;
  currentMonth: string;
  today: string;
  xpByDay: ReadonlyMap<string, number>;
};

const MONDAY = Date.UTC(2024, 0, 1);

/** One month as a table: days with practice are filled in, with the XP earned. */
export function StreakCalendar({ t, language, month, currentMonth, today, xpByDay }: Props) {
  const locale = language === "bn" ? "bn-BD" : "en-GB";
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  const dayLabel = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" });
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  return (
    <section aria-labelledby="calendar-heading" className="flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/streak?month=${previous}`} className="rounded-md px-2 py-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
          ← <span className="sr-only">{t.previousMonth}</span>
        </Link>
        <h2 id="calendar-heading" className="font-semibold">
          {title}
        </h2>
        {next <= currentMonth ? (
          <Link href={`/streak?month=${next}`} className="rounded-md px-2 py-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
            → <span className="sr-only">{t.nextMonth}</span>
          </Link>
        ) : (
          <span className="w-8" aria-hidden="true" />
        )}
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-center text-sm" data-testid="streak-calendar">
        <caption className="sr-only">{format(t.calendarCaption, { month: title })}</caption>
        <thead>
          <tr>
            {Array.from({ length: 7 }, (_, i) => {
              const date = new Date(MONDAY + i * 86_400_000);
              return (
                <th key={i} scope="col" className="text-xs font-medium text-muted-foreground">
                  <abbr title={weekdayLong.format(date)} className="no-underline">
                    {weekday.format(date)}
                  </abbr>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, w) => (
            <tr key={w}>
              {week.map((day, d) => {
                if (!day) return <td key={d} />;
                const xp = xpByDay.get(day) ?? 0;
                const label = dayLabel.format(new Date(`${day}T00:00:00Z`));
                return (
                  <td
                    key={d}
                    data-active={xp > 0}
                    data-date={day}
                    aria-current={day === today ? "date" : undefined}
                    className={`h-11 rounded-lg align-middle ${xp > 0 ? "bg-primary text-primary-foreground" : "bg-muted/50"} ${
                      day === today ? "ring-2 ring-ring" : ""
                    }`}
                  >
                    <span className="sr-only">{xp > 0 ? format(t.activeDay, { date: label, xp }) : format(t.inactiveDay, { date: label })}</span>
                    <span aria-hidden="true" className="flex flex-col leading-tight">
                      <span>{Number(day.slice(8))}</span>
                      {xp > 0 && <span className="text-[10px] opacity-90">{xp}</span>}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
