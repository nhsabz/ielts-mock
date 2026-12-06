import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { diagnosticSetSchema, type DiagnosticSet } from "@/lib/content/diagnostic-schema";
import { listSampleDiagnosticSets } from "@/lib/content/samples";
import { grammarResultSchema, type Diagnostic, type GrammarResult } from "@/lib/diagnostic/types";
import type { Skill } from "@/lib/skills";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

/**
 * Diagnostics are read with the user's own session (row-level security) and
 * written with the service role, scoped to the user, so a student can't
 * change their own grammar score.
 */

const COLUMNS =
  "id, user_id, set_id, started_at, completed_at, grammar_answers, grammar_score, grammar_total, grammar_result, reading_attempt_id, listening_attempt_id, writing_attempt_id, speaking_attempt_id";

const rowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  set_id: z.string(),
  started_at: z.string(),
  completed_at: z.string().nullable(),
  grammar_answers: z.record(z.string(), z.string()).nullable().catch(null),
  grammar_score: z.number().nullable(),
  grammar_total: z.number().nullable(),
  grammar_result: grammarResultSchema.nullable().catch(null),
  reading_attempt_id: z.string().nullable(),
  listening_attempt_id: z.string().nullable(),
  writing_attempt_id: z.string().nullable(),
  speaking_attempt_id: z.string().nullable(),
});

function toDiagnostic(row: z.infer<typeof rowSchema>): Diagnostic {
  const grammar =
    row.grammar_answers && row.grammar_score !== null && row.grammar_total !== null && row.grammar_result
      ? { answers: row.grammar_answers, score: row.grammar_score, total: row.grammar_total, result: row.grammar_result }
      : null;
  return {
    id: row.id,
    userId: row.user_id,
    setId: row.set_id,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    grammar,
    attempts: {
      reading: row.reading_attempt_id,
      listening: row.listening_attempt_id,
      writing: row.writing_attempt_id,
      speaking: row.speaking_attempt_id,
    },
  };
}

// ---- Mock store (Playwright) ----
const globalStore = globalThis as typeof globalThis & { __mockDiagnostics?: Map<string, Diagnostic> };
function mockDiagnostics(): Map<string, Diagnostic> {
  globalStore.__mockDiagnostics ??= new Map();
  return globalStore.__mockDiagnostics;
}

// ---- Sets ----

/** A diagnostic set with its answer key. Server only: never send it to the browser as is. */
export async function getDiagnosticSet(id: string): Promise<DiagnosticSet | null> {
  if (isMockAuthEnabled()) return listSampleDiagnosticSets().find((s) => s.id === id) ?? null;
  const { data, error } = await createSupabaseAdminClient()
    .from("diagnostic_sets")
    .select("content")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load diagnostic set: ${error.message}`);
  if (!data) return null;
  const parsed = diagnosticSetSchema.safeParse((data as { content: unknown }).content);
  return parsed.success ? parsed.data : null;
}

/** The set new diagnostics use: the first published one by id. */
export async function pickDiagnosticSetId(): Promise<string | null> {
  if (isMockAuthEnabled()) return listSampleDiagnosticSets()[0]?.id ?? null;
  const { data, error } = await createSupabaseAdminClient()
    .from("diagnostic_sets")
    .select("id")
    .eq("published", true)
    .order("id")
    .limit(1);
  if (error) throw new Error(`Could not load diagnostic sets: ${error.message}`);
  return z.array(z.object({ id: z.string() })).parse(data)[0]?.id ?? null;
}

// ---- Diagnostics ----

/** The user's newest diagnostic, finished or not. */
export async function getLatestDiagnostic(user: AuthUser): Promise<Diagnostic | null> {
  if (isMockAuthEnabled()) {
    return (
      [...mockDiagnostics().values()]
        .filter((d) => d.userId === user.id)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null
    );
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("diagnostics")
    .select(COLUMNS)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load diagnostic: ${error.message}`);
  return data ? toDiagnostic(rowSchema.parse(data)) : null;
}

/** When the user finished each diagnostic (for XP). */
export async function listCompletedDiagnosticTimes(user: AuthUser): Promise<string[]> {
  if (isMockAuthEnabled()) {
    return [...mockDiagnostics().values()].flatMap((d) => (d.userId === user.id && d.completedAt ? [d.completedAt] : []));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("diagnostics")
    .select("completed_at")
    .eq("user_id", user.id)
    .not("completed_at", "is", null)
    .limit(1000);
  if (error) throw new Error(`Could not load diagnostics: ${error.message}`);
  return z
    .array(z.object({ completed_at: z.string() }))
    .parse(data)
    .map((r) => new Date(r.completed_at).toISOString());
}

/** The user's unfinished diagnostic that uses this attempt as a section, if any. */
export async function findOpenDiagnosticForAttempt(user: AuthUser, attemptId: string): Promise<Diagnostic | null> {
  const latest = await getLatestDiagnostic(user);
  if (!latest || latest.completedAt) return null;
  return Object.values(latest.attempts).includes(attemptId) ? latest : null;
}

export async function createDiagnostic(user: AuthUser, setId: string): Promise<string> {
  if (isMockAuthEnabled()) {
    const id = randomUUID();
    mockDiagnostics().set(id, {
      id,
      userId: user.id,
      setId,
      startedAt: new Date().toISOString(),
      completedAt: null,
      grammar: null,
      attempts: { reading: null, listening: null, writing: null, speaking: null },
    });
    return id;
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("diagnostics")
    .insert({ user_id: user.id, set_id: setId })
    .select("id")
    .single();
  if (error) throw new Error(`Could not start diagnostic: ${error.message}`);
  return z.object({ id: z.string() }).parse(data).id;
}

type Patch = {
  grammar?: { answers: Record<string, string>; score: number; total: number; result: GrammarResult };
  attempt?: { skill: Skill; attemptId: string };
  completed?: true;
};

/** Updates the user's own diagnostic. Returns false if it isn't theirs. */
export async function updateDiagnostic(user: AuthUser, id: string, patch: Patch): Promise<boolean> {
  if (isMockAuthEnabled()) {
    const current = mockDiagnostics().get(id);
    if (!current || current.userId !== user.id) return false;
    mockDiagnostics().set(id, {
      ...current,
      grammar: patch.grammar ?? current.grammar,
      attempts: patch.attempt ? { ...current.attempts, [patch.attempt.skill]: patch.attempt.attemptId } : current.attempts,
      completedAt: patch.completed ? (current.completedAt ?? new Date().toISOString()) : current.completedAt,
    });
    return true;
  }
  const values: Record<string, unknown> = {};
  if (patch.grammar) {
    values.grammar_answers = patch.grammar.answers;
    values.grammar_score = patch.grammar.score;
    values.grammar_total = patch.grammar.total;
    values.grammar_result = patch.grammar.result;
  }
  if (patch.attempt) values[`${patch.attempt.skill}_attempt_id`] = patch.attempt.attemptId;
  if (patch.completed) values.completed_at = new Date().toISOString();

  let query = createSupabaseAdminClient().from("diagnostics").update(values).eq("id", id).eq("user_id", user.id);
  // Never move the finish time once set.
  if (patch.completed) query = query.is("completed_at", null);
  const { data, error } = await query.select("id");
  if (error) throw new Error(`Could not save diagnostic: ${error.message}`);
  return (data ?? []).length > 0 || Boolean(patch.completed);
}
