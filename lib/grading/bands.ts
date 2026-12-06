import { CRITERIA, type WritingGrade } from "./schema";

/**
 * Official IELTS rounding of an average to a band: a fraction below .25 rounds
 * down to the whole band, .25 up to below .75 becomes .5, and .75 or more
 * rounds up to the next whole band.
 */
export function roundBand(average: number): number {
  const clamped = Math.min(9, Math.max(0, average));
  // Guards against float noise such as 6.749999999.
  const value = Math.round(clamped * 1000) / 1000;
  const whole = Math.floor(value);
  const fraction = value - whole;
  if (fraction < 0.25) return whole;
  if (fraction < 0.75) return whole + 0.5;
  return whole + 1;
}

/** A task's band: the four criteria averaged and rounded. The model's own overall band is ignored. */
export function taskBand(grade: Pick<WritingGrade, "criteria">): number {
  const total = CRITERIA.reduce((sum, c) => sum + grade.criteria[c].band, 0);
  return roundBand(total / CRITERIA.length);
}

/** Writing band from both tasks: Task 2 counts twice as much as Task 1. */
export function writingBand(task1: number | null, task2: number | null): number | null {
  if (task1 === null && task2 === null) return null;
  if (task1 === null) return task2;
  if (task2 === null) return task1;
  return roundBand((task1 + 2 * task2) / 3);
}
