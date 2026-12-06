import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import type { OwnKey } from "@/lib/grading/config";
import { decryptSecret, encryptSecret, keyHint } from "@/lib/grading/secret-box";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

export const OWN_KEY_PROVIDERS = ["gemini", "openrouter"] as const;
export type OwnKeyProvider = (typeof OWN_KEY_PROVIDERS)[number];

/** What the settings page may show: never the key itself. */
export type OwnKeySettings = { provider: OwnKeyProvider; hint: string; updatedAt: string };

type StoredKey = { provider: OwnKeyProvider; ciphertext: string; hint: string; updatedAt: string };
const globalStore = globalThis as typeof globalThis & { __mockApiKeys?: Map<string, StoredKey> };
function mockKeys(): Map<string, StoredKey> {
  globalStore.__mockApiKeys ??= new Map();
  return globalStore.__mockApiKeys;
}

function encryptionSecret(): string | null {
  const secret = process.env.API_KEY_ENCRYPTION_SECRET;
  return secret && secret.length >= 16 ? secret : null;
}

/** Own keys need API_KEY_ENCRYPTION_SECRET; without it the settings page explains why it's off. */
export function ownKeysEnabled(): boolean {
  return encryptionSecret() !== null;
}

const settingsRow = z.object({ provider: z.enum(OWN_KEY_PROVIDERS), key_hint: z.string(), updated_at: z.string() });

export async function getOwnKeySettings(user: AuthUser): Promise<OwnKeySettings | null> {
  if (isMockAuthEnabled()) {
    const stored = mockKeys().get(user.id);
    return stored ? { provider: stored.provider, hint: stored.hint, updatedAt: stored.updatedAt } : null;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_api_keys")
    .select("provider, key_hint, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load key settings: ${error.message}`);
  if (!data) return null;
  const row = settingsRow.parse(data);
  return { provider: row.provider, hint: row.key_hint, updatedAt: row.updated_at };
}

/** Encrypts and stores the user's key. Users can't write this table, so the service role does it for them. */
export async function saveOwnKey(user: AuthUser, provider: OwnKeyProvider, apiKey: string): Promise<boolean> {
  const secret = encryptionSecret();
  if (!secret) return false;
  const stored: StoredKey = {
    provider,
    ciphertext: encryptSecret(apiKey.trim(), secret),
    hint: keyHint(apiKey),
    updatedAt: new Date().toISOString(),
  };
  if (isMockAuthEnabled()) {
    mockKeys().set(user.id, stored);
    return true;
  }
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("user_api_keys").upsert({
    user_id: user.id,
    provider: stored.provider,
    key_ciphertext: stored.ciphertext,
    key_hint: stored.hint,
    updated_at: stored.updatedAt,
  });
  return !error;
}

export async function deleteOwnKey(user: AuthUser): Promise<boolean> {
  if (isMockAuthEnabled()) {
    mockKeys().delete(user.id);
    return true;
  }
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("user_api_keys").delete().eq("user_id", user.id);
  return !error;
}

const keyRow = z.object({ provider: z.enum(OWN_KEY_PROVIDERS), key_ciphertext: z.string() });

/** For the worker only: the decrypted key, or null. The key is never logged. */
export async function loadOwnKey(userId: string): Promise<OwnKey | null> {
  const secret = encryptionSecret();
  if (!secret) return null;
  let stored: { provider: OwnKeyProvider; ciphertext: string } | null = null;
  if (isMockAuthEnabled()) {
    stored = mockKeys().get(userId) ?? null;
  } else {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.from("user_api_keys").select("provider, key_ciphertext").eq("user_id", userId).maybeSingle();
    const row = data ? keyRow.safeParse(data) : null;
    stored = row?.success ? { provider: row.data.provider, ciphertext: row.data.key_ciphertext } : null;
  }
  if (!stored) return null;
  const apiKey = decryptSecret(stored.ciphertext, secret);
  return apiKey ? { provider: stored.provider, apiKey } : null;
}
