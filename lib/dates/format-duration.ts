/** 125 -> "02:05", 3725 -> "1:02:05". Negative values are shown as zero. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Splits seconds into whole minutes and remaining seconds. */
export function minutesAndSeconds(totalSeconds: number): { m: number; s: number } {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return { m: Math.floor(seconds / 60), s: seconds % 60 };
}
