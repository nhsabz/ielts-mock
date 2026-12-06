import "server-only";
import type { Attempt } from "@/lib/attempts/types";
import type { AuthUser } from "@/lib/auth/session";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { listSubmittedAttempts } from "./attempts";
import { listTests } from "./content";

export type ReportRow = Attempt & { submittedAt: string; title: string };

/** Submitted attempts with a display title (the test's title, or "Custom Task n"). */
export async function loadReportRows(user: AuthUser, t: Dictionary): Promise<ReportRow[]> {
  const attempts = await listSubmittedAttempts(user);
  const skills = [...new Set(attempts.filter((a) => a.testId).map((a) => a.skill))];
  const lists = await Promise.all(skills.map((skill) => listTests(skill)));
  const titles = new Map(lists.flat().map((test) => [test.id, test.title]));
  return attempts.map((a) => ({
    ...a,
    submittedAt: a.submittedAt ?? a.startedAt,
    title:
      (a.testId && titles.get(a.testId)) ||
      (a.mode === "custom" ? format(t.writing.customTitle, { n: a.state.custom?.taskNo ?? 2 }) : t.skills[a.skill].name),
  }));
}
