"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import type { AuthUser } from "@/lib/auth/session";
import { createAttempt, getOwnAttempt, saveAttemptProgress } from "@/lib/db/attempts";
import { getListeningTest, getReadingTest } from "@/lib/db/content";
import { createDiagnostic, getDiagnosticSet, getLatestDiagnostic, pickDiagnosticSetId, updateDiagnostic } from "@/lib/db/diagnostic";
import { loadDiagnosticSections } from "@/lib/diagnostic/load";
import { allSubmitted, markGrammar, sectionStatuses } from "@/lib/diagnostic/estimate";
import type { Diagnostic } from "@/lib/diagnostic/types";

/** The user's unfinished diagnostic, or a redirect to the diagnostic page. */
async function openDiagnostic(user: AuthUser, id: unknown): Promise<Diagnostic> {
  const latest = await getLatestDiagnostic(user);
  if (!latest || latest.completedAt || latest.id !== id) redirect("/diagnostic");
  return latest;
}

/** Starts a new diagnostic, unless one is already in progress. */
export async function startDiagnostic(): Promise<void> {
  const { user } = await requireUser();
  const latest = await getLatestDiagnostic(user);
  if (!latest || latest.completedAt) {
    const setId = await pickDiagnosticSetId();
    if (!setId) redirect("/diagnostic?error=unavailable");
    await createDiagnostic(user, setId);
  }
  redirect("/diagnostic");
}

const answerKey = z.string().regex(/^[A-D]$/);

/** Marks the grammar and vocabulary questions on the server. */
export async function submitGrammar(formData: FormData): Promise<void> {
  const { user } = await requireUser();
  const diagnostic = await openDiagnostic(user, formData.get("diagnosticId"));
  if (diagnostic.grammar) redirect("/diagnostic");
  const set = await getDiagnosticSet(diagnostic.setId);
  if (!set) redirect("/diagnostic?error=unavailable");

  const answers: Record<string, string> = {};
  for (const q of set.grammar) {
    const value = answerKey.safeParse(formData.get(`q${q.number}`));
    if (value.success) answers[String(q.number)] = value.data;
  }
  const { score, total, result } = markGrammar(set, answers);
  await updateDiagnostic(user, diagnostic.id, { grammar: { answers, score, total, result } });
  redirect("/diagnostic");
}

const sectionSchema = z.enum(["reading", "listening", "writing", "speaking"]);

/** Opens a section: resumes its attempt or starts one and links it to the diagnostic. */
export async function startSection(formData: FormData): Promise<void> {
  const { user } = await requireUser();
  const diagnostic = await openDiagnostic(user, formData.get("diagnosticId"));
  const section = sectionSchema.safeParse(formData.get("section"));
  if (!section.success) redirect("/diagnostic");
  const skill = section.data;

  const linked = diagnostic.attempts[skill] ? await getOwnAttempt(user, diagnostic.attempts[skill]) : null;
  if (linked) redirect(linked.submittedAt ? `/results/${linked.id}` : screenUrl(skill, linked.id, linked.testId));

  const set = await getDiagnosticSet(diagnostic.setId);
  if (!set) redirect("/diagnostic?error=unavailable");

  let attemptId: string;
  let testId: string | null = null;
  if (skill === "reading" || skill === "listening") {
    const test = skill === "reading" ? await getReadingTest(set.reading.testId) : await getListeningTest(set.listening.testId);
    if (!test) redirect("/diagnostic?error=unavailable");
    testId = test.id;
    // Listening is paced by its audio; Reading runs against the test's own clock.
    attemptId = await createAttempt(user, {
      skill,
      testId,
      mode: "practice",
      timed: skill === "reading",
      durationMin: test.durationMin,
    });
  } else if (skill === "writing") {
    attemptId = await createAttempt(user, { skill, testId: null, mode: "custom", timed: true, durationMin: set.writing.minutes });
    await saveAttemptProgress(user, attemptId, {}, { custom: { taskNo: 2, prompt: set.writing.prompt } });
  } else {
    attemptId = await createAttempt(user, { skill, testId: null, mode: "custom", timed: false, durationMin: null });
    await saveAttemptProgress(user, attemptId, {}, { speakingCustom: set.speaking });
  }
  await updateDiagnostic(user, diagnostic.id, { attempt: { skill, attemptId } });
  redirect(screenUrl(skill, attemptId, testId));
}

function screenUrl(skill: z.infer<typeof sectionSchema>, attemptId: string, testId: string | null): string {
  if (skill === "writing") return `/writing/custom/${attemptId}`;
  if (skill === "speaking") return `/speaking/custom/${attemptId}`;
  return `/${skill}/${testId}/test?attempt=${attemptId}`;
}

/** Closes the diagnostic once every section is submitted and opens the result. */
export async function finishDiagnostic(formData: FormData): Promise<void> {
  const { user } = await requireUser();
  const diagnostic = await openDiagnostic(user, formData.get("diagnosticId"));
  const { estimates } = await loadDiagnosticSections(user, diagnostic);
  if (!allSubmitted(sectionStatuses(diagnostic, estimates))) redirect("/diagnostic");
  await updateDiagnostic(user, diagnostic.id, { completed: true });
  redirect("/diagnostic/result");
}
