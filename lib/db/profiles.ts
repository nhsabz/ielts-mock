import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { LANGUAGES, TEST_TYPES, type Profile, type ProfileInput } from "@/lib/profile/schema";
import { createSupabaseServerClient } from "./supabase-server";

const profileRowSchema = z.object({
  user_id: z.string(),
  display_name: z.string().nullable(),
  target_band: z.coerce.number(),
  exam_date: z.string().nullable(),
  test_type: z.enum(TEST_TYPES),
  language: z.enum(LANGUAGES),
});

const PROFILE_COLUMNS = "user_id, display_name, target_band, exam_date, test_type, language";

function toProfile(row: z.infer<typeof profileRowSchema>): Profile {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    targetBand: row.target_band,
    examDate: row.exam_date ?? undefined,
    testType: row.test_type,
    language: row.language,
  };
}

// In-memory store used only with mock auth (Playwright). Kept on globalThis so
// every route in the dev server sees the same data.
const globalStore = globalThis as typeof globalThis & { __mockProfiles?: Map<string, Profile> };
function mockProfiles(): Map<string, Profile> {
  globalStore.__mockProfiles ??= new Map();
  return globalStore.__mockProfiles;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  if (isMockAuthEnabled()) {
    return mockProfiles().get(userId) ?? null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`Could not load profile: ${error.message}`);
  }
  return data ? toProfile(profileRowSchema.parse(data)) : null;
}

/** Creates or updates the signed-in user's profile. Returns false if the write failed. */
export async function saveProfile(user: AuthUser, input: ProfileInput): Promise<boolean> {
  if (isMockAuthEnabled()) {
    const existing = mockProfiles().get(user.id);
    mockProfiles().set(user.id, {
      ...input,
      userId: user.id,
      displayName: existing?.displayName ?? user.displayName,
    });
    return true;
  }

  const supabase = await createSupabaseServerClient();
  const existing = await getProfile(user.id);
  const { error } = await supabase.from("profiles").upsert({
    user_id: user.id,
    display_name: existing?.displayName ?? user.displayName?.slice(0, 80) ?? null,
    target_band: input.targetBand,
    exam_date: input.examDate ?? null,
    test_type: input.testType,
    language: input.language,
  });
  return !error;
}
