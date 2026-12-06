"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { OWN_KEY_PROVIDERS, deleteOwnKey, saveOwnKey } from "@/lib/db/api-keys";
import { saveGoals } from "@/lib/db/goals";
import { goalsSchema } from "@/lib/progress/goals";

export type OwnKeyError = "key_short" | "key_long" | "failed";
export type OwnKeyState = { status?: "saved" | "removed"; error?: OwnKeyError };

const keySchema = z.object({ provider: z.enum(OWN_KEY_PROVIDERS), apiKey: z.string().trim() });

/** Saves the user's own grading key, encrypted. The key is never sent back to the browser. */
export async function saveOwnKeyAction(_previous: OwnKeyState, formData: FormData): Promise<OwnKeyState> {
  const { user } = await requireUser();
  const parsed = keySchema.safeParse({ provider: formData.get("provider"), apiKey: formData.get("apiKey") ?? "" });
  if (!parsed.success) return { error: "failed" };
  const { provider, apiKey } = parsed.data;
  if (apiKey.length < 20) return { error: "key_short" };
  if (apiKey.length > 300 || /\s/.test(apiKey)) return { error: "key_long" };
  const ok = await saveOwnKey(user, provider, apiKey).catch(() => false);
  if (!ok) return { error: "failed" };
  revalidatePath("/settings");
  return { status: "saved" };
}

export async function removeOwnKeyAction(): Promise<OwnKeyState> {
  const { user } = await requireUser();
  const ok = await deleteOwnKey(user).catch(() => false);
  if (!ok) return { error: "failed" };
  revalidatePath("/settings");
  return { status: "removed" };
}

export type GoalsState = { status?: "saved"; error?: boolean };

export async function saveGoalsAction(_previous: GoalsState, formData: FormData): Promise<GoalsState> {
  const { user } = await requireUser();
  const parsed = goalsSchema.safeParse({
    minutes: formData.get("minutes"),
    questions: formData.get("questions"),
    tasks: formData.get("tasks"),
  });
  if (!parsed.success) return { error: true };
  const ok = await saveGoals(user, parsed.data).catch(() => false);
  if (!ok) return { error: true };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { status: "saved" };
}
