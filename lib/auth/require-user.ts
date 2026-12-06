import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getProfile } from "@/lib/db/profiles";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile/schema";
import { getCurrentUser, type AuthUser } from "./session";

const currentUser = cache(getCurrentUser);
const profileFor = cache(getProfile);

/** For pages and actions that need a signed-in, onboarded user. Redirects otherwise. */
export async function requireUser(): Promise<{ user: AuthUser; profile: Profile; t: Dictionary }> {
  const user = await currentUser();
  if (!user) {
    redirect("/login");
  }
  const profile = await profileFor(user.id);
  if (!profile) {
    redirect("/onboarding");
  }
  return { user, profile, t: getDictionary(profile.language) };
}
