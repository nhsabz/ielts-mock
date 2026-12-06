import "server-only";
import type { AuthUser } from "@/lib/auth/session";
import { listSubmittedAttempts } from "@/lib/db/attempts";
import { listTests } from "@/lib/db/content";
import type { Diagnostic } from "@/lib/diagnostic/types";
import { weakAreas, type BandRange } from "@/lib/diagnostic/estimate";
import { loadDiagnosticSections } from "@/lib/diagnostic/load";
import type { Profile } from "@/lib/profile/schema";
import { homeDate, latestBands, weakQuestionTypes } from "@/lib/reports/summary";
import { SKILLS, type Skill } from "@/lib/skills";
import { LESSONS } from "@/lib/study";
import { buildCatalog, buildPlanInputs, describeWeakAreas } from "./build";
import type { PlanInputs } from "./schema";

/**
 * Collects what a study plan is made from: the diagnostic (when there is one),
 * the latest band per skill from practice, weak question types, and the tests
 * and lessons the plan may link to.
 */
export async function gatherPlanInputs(
  user: AuthUser,
  profile: Profile,
  diagnostic: Diagnostic | null,
  now: number,
): Promise<PlanInputs> {
  const [submitted, tests, sections] = await Promise.all([
    listSubmittedAttempts(user),
    Promise.all(SKILLS.map((skill) => listTests(skill))).then((lists) => lists.flat()),
    diagnostic ? loadDiagnosticSections(user, diagnostic) : null,
  ]);

  const latest = latestBands(submitted);
  const estimates = sections?.estimates ?? null;
  const diagnosticAttempts = sections?.attempts ?? null;
  // The diagnostic's range when it has one, otherwise the latest practice band.
  const bands: Partial<Record<Skill, BandRange | null>> = Object.fromEntries(
    SKILLS.map((skill) => {
      const range = estimates?.[skill].range;
      const band = latest[skill]?.band;
      return [skill, range ?? (band === undefined ? null : { low: band, mid: band, high: band })];
    }),
  );

  const weak = [
    ...(estimates && diagnosticAttempts
      ? describeWeakAreas(
          weakAreas({ estimates, grammar: diagnostic?.grammar?.result ?? null, attempts: diagnosticAttempts, targetBand: profile.targetBand }),
        )
      : []),
    ...weakQuestionTypes(submitted, now).map((w) => `${w.skill} question type ${w.type}: ${w.correct}/${w.total} correct in practice`),
  ];

  return buildPlanInputs({
    profile,
    today: homeDate(now),
    bands,
    weakAreas: [...new Set(weak)],
    catalog: buildCatalog(tests, LESSONS, profile.testType, new Set(submitted.flatMap((a) => (a.testId ? [a.testId] : [])))),
  });
}
