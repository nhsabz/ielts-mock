import type { EssayOutcome } from "./run.ts";

export type ProviderSummary = {
  provider: string;
  model: string;
  essays: number;
  /** Essays that got a band. */
  graded: number;
  /** Mean absolute error against the examiner band, over graded essays. */
  meanAbsError: number | null;
  /** Share of graded essays within ±0.5 band of the examiner, in %. */
  withinHalfBand: number | null;
  /** Share of replies that were not valid JSON in the grade's shape, in %. */
  invalidJson: number | null;
  /** Average time per essay in ms (all replies for that essay). */
  avgMs: number | null;
};

const round = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;

export function summarize(provider: string, model: string, outcomes: EssayOutcome[]): ProviderSummary {
  const graded = outcomes.filter((o): o is EssayOutcome & { absError: number } => o.absError !== null);
  const replies = outcomes.reduce((sum, o) => sum + o.replies, 0);
  const invalid = outcomes.reduce((sum, o) => sum + o.invalidReplies, 0);
  const answered = outcomes.filter((o) => o.replies > 0);
  return {
    provider,
    model,
    essays: outcomes.length,
    graded: graded.length,
    meanAbsError: graded.length ? round(graded.reduce((s, o) => s + o.absError, 0) / graded.length, 2) : null,
    withinHalfBand: graded.length ? round((graded.filter((o) => o.absError <= 0.5).length / graded.length) * 100, 1) : null,
    invalidJson: replies ? round((invalid / replies) * 100, 1) : null,
    avgMs: answered.length ? Math.round(answered.reduce((s, o) => s + o.ms, 0) / answered.length) : null,
  };
}

const HEADERS = ["Provider", "Model", "Graded", "MAE", "Within ±0.5", "Invalid JSON", "Avg time"] as const;

function cells(s: ProviderSummary): string[] {
  const dash = "–";
  return [
    s.provider,
    s.model,
    `${s.graded}/${s.essays}`,
    s.meanAbsError === null ? dash : s.meanAbsError.toFixed(2),
    s.withinHalfBand === null ? dash : `${s.withinHalfBand.toFixed(1)}%`,
    s.invalidJson === null ? dash : `${s.invalidJson.toFixed(1)}%`,
    s.avgMs === null ? dash : `${(s.avgMs / 1000).toFixed(1)} s`,
  ];
}

/** A plain-text table, one row per provider, with columns padded to line up. */
export function formatTable(summaries: ProviderSummary[]): string {
  const rows = [Array.from(HEADERS), ...summaries.map(cells)];
  const widths = HEADERS.map((_, col) => Math.max(...rows.map((r) => (r[col] ?? "").length)));
  const line = (r: string[]) => r.map((cell, col) => cell.padEnd(widths[col] ?? 0)).join("  ").trimEnd();
  return [line(rows[0] ?? []), widths.map((w) => "-".repeat(w)).join("  "), ...rows.slice(1).map(line)].join("\n");
}

/** eval/results/<date>.json, or <date>-2.json and so on if that day already has results. */
export function resultFileName(date: string, taken: (name: string) => boolean): string {
  let name = `${date}.json`;
  for (let n = 2; taken(name); n++) name = `${date}-${n}.json`;
  return name;
}
