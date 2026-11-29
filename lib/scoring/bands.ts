import type { TestType } from "@/lib/content/schema";

/**
 * Raw score (out of 40) -> band. These are the widely published APPROXIMATE
 * conversion tables used by preparation materials. They are NOT official:
 * the real tables vary slightly from test to test, and results here are
 * estimates only.
 *
 * Each row is [minimum raw score, band]; rows are checked from the top.
 */
type Table = readonly (readonly [number, number])[];

const LISTENING: Table = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5],
  [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [3, 2], [2, 1.5], [1, 1],
];

const ACADEMIC_READING: Table = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5],
  [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [3, 2], [2, 1.5], [1, 1],
];

const GENERAL_READING: Table = [
  [40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5],
  [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5], [4, 2], [2, 1.5], [1, 1],
];

function tableFor(skill: "reading" | "listening", testType: TestType): Table {
  if (skill === "listening") return LISTENING;
  return testType === "academic" ? ACADEMIC_READING : GENERAL_READING;
}

/**
 * Converts a raw score to a band. Shorter practice tests (fewer than 40
 * questions) are scaled to 40 first, so the band is a rough estimate.
 */
export function rawScoreToBand(
  skill: "reading" | "listening",
  testType: TestType,
  rawScore: number,
  totalQuestions: number,
): number {
  if (totalQuestions <= 0) return 0;
  const outOf40 = Math.round((Math.min(rawScore, totalQuestions) / totalQuestions) * 40);
  const row = tableFor(skill, testType).find(([min]) => outOf40 >= min);
  return row ? row[1] : 0;
}
