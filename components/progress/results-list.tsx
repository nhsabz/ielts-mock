import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatClock } from "@/lib/dates/format-duration";
import { shortDate } from "@/lib/dates/format-date";
import type { ReportRow } from "@/lib/db/reports";
import type { Dictionary } from "@/lib/i18n";
import type { Language } from "@/lib/profile/schema";
import { SKILL_STYLE } from "@/lib/study/skill-style";

type Props = { t: Dictionary; rows: ReportRow[]; language: Language };

/** Finished tests as tappable rows: works as a list on phones and lines up like a table on wider screens. */
export function ResultsList({ t, rows, language }: Props) {
  const r = t.reports;
  return (
    <ul className="flex flex-col divide-y rounded-2xl border" data-testid="results-list">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={`/results/${row.id}`}
            className="flex items-center gap-3 p-3 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-xl text-lg font-bold tabular-nums ${SKILL_STYLE[row.skill].badge}`}
              aria-label={`${r.band} ${row.band?.toFixed(1) ?? "–"}`}
            >
              {row.band === null ? "–" : row.band.toFixed(1)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">{row.title}</span>
              <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                <span>{t.skills[row.skill].name}</span>
                <span>{shortDate(row.submittedAt, language)}</span>
                {row.rawScore !== null && row.totalQuestions !== null && (
                  <span>
                    {r.score} {row.rawScore}/{row.totalQuestions}
                  </span>
                )}
                {row.timeSpentSec !== null && <span>{formatClock(row.timeSpentSec)}</span>}
                {row.band === null && row.skill === "writing" && <span>{r.grading}</span>}
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
