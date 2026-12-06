import "server-only";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { loadOwnKey } from "@/lib/db/api-keys";
import { countUserMessagesSince } from "@/lib/db/tutor";
import { dailyTutorLimit, type OwnKey } from "@/lib/grading/config";
import { startOfUtcDay } from "./schema";

/** Messages left today, or null when the student uses their own key (no limit). */
export type Allowance = { left: number; limit: number } | null;

/** The student's own API key, if they saved one (never in test mode). */
export async function tutorOwnKey(user: AuthUser): Promise<OwnKey | null> {
  return isMockAuthEnabled() ? null : loadOwnKey(user.id);
}

/** Students with their own key use their own quota, so the shared daily limit doesn't apply. */
export async function tutorAllowance(user: AuthUser, ownKey: OwnKey | null, now: Date): Promise<Allowance> {
  if (ownKey) return null;
  const limit = dailyTutorLimit();
  const used = await countUserMessagesSince(user, startOfUtcDay(now));
  return { left: Math.max(0, limit - used), limit };
}
