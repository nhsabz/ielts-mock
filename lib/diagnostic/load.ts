import "server-only";
import type { Attempt } from "@/lib/attempts/types";
import type { AuthUser } from "@/lib/auth/session";
import { getOwnAttempt } from "@/lib/db/attempts";
import { listOwnRecordings } from "@/lib/db/speaking";
import { listWritingSubmissions } from "@/lib/db/writing";
import { MIN_GRADABLE_WORDS, MIN_SPEECH_SECONDS } from "@/lib/grading/config";
import { SKILLS, type Skill } from "@/lib/skills";
import { skillEstimates, type SkillEstimate } from "./estimate";
import type { Diagnostic } from "./types";

export type DiagnosticSections = {
  /** The attempt behind each section (null if not started). */
  attempts: Record<Skill, Attempt | null>;
  estimates: Record<Skill, SkillEstimate>;
};

/** Writing/Speaking sections handed in without a band because they were too short to grade. */
async function tooShortSections(user: AuthUser, attempts: Record<Skill, Attempt | null>): Promise<Set<Skill>> {
  const short = new Set<Skill>();
  const writing = attempts.writing;
  if (writing?.submittedAt && writing.band === null) {
    const essays = await listWritingSubmissions(user, writing.id);
    if (essays.every((e) => e.wordCount < MIN_GRADABLE_WORDS)) short.add("writing");
  }
  const speaking = attempts.speaking;
  if (speaking?.submittedAt && speaking.band === null) {
    const recordings = await listOwnRecordings(user, speaking.id);
    if (recordings.reduce((sum, r) => sum + r.durationSec, 0) < MIN_SPEECH_SECONDS) short.add("speaking");
  }
  return short;
}

/** Each section's attempt and band estimate. */
export async function loadDiagnosticSections(user: AuthUser, diagnostic: Diagnostic): Promise<DiagnosticSections> {
  const loaded = await Promise.all(
    SKILLS.map(async (skill) => {
      const id = diagnostic.attempts[skill];
      return [skill, id ? await getOwnAttempt(user, id) : null] as const;
    }),
  );
  const attempts = Object.fromEntries(loaded) as Record<Skill, Attempt | null>;
  return { attempts, estimates: skillEstimates(attempts, await tooShortSections(user, attempts)) };
}
