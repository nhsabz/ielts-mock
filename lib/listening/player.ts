/** Playback speeds offered in Practice mode. Exam mode always plays at 1×. */
export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

/** How far the skip buttons jump, in seconds. */
export const SKIP_SECONDS = 10;

/** Length of the Exam-mode final review after the last part ends. */
export const REVIEW_SECONDS = 120;

const VOLUME_KEY = "openmock:volume";

/** Keeps a position inside the track. Unknown lengths (NaN, Infinity) only stop it going below 0. */
export function clampTime(seconds: number, duration: number): number {
  const floor = Math.max(0, seconds);
  return Number.isFinite(duration) && duration > 0 ? Math.min(floor, duration) : floor;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.8;
  return Math.min(1, Math.max(0, value));
}

/** The volume chosen in the sound check, so the test starts at the same level. */
export function readSavedVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY);
    return raw === null ? 0.8 : clampVolume(Number(raw));
  } catch {
    return 0.8;
  }
}

export function saveVolume(value: number): void {
  try {
    window.localStorage.setItem(VOLUME_KEY, String(clampVolume(value)));
  } catch {
    // Private browsing can block storage; the volume just isn't remembered.
  }
}

/**
 * The Exam-mode time limit, in seconds since the attempt started: the end of
 * the final review. Null while the recording is still playing.
 */
export function reviewLimitSeconds(reviewEndsAt: string | undefined, startedAt: string): number | null {
  if (!reviewEndsAt) return null;
  const end = Date.parse(reviewEndsAt);
  const start = Date.parse(startedAt);
  if (Number.isNaN(end) || Number.isNaN(start)) return null;
  return Math.max(0, Math.ceil((end - start) / 1000));
}
