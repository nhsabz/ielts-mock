import "server-only";
import { cookies } from "next/headers";
import { getSiteUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { MOCK_AUTH_COOKIE, isMockAuthEnabled } from "./mock-mode";

export type AuthUser = {
  id: string;
  email: string | null;
  displayName: string | null;
};

function nameFromEmail(email: string | null | undefined): string | null {
  const localPart = email?.split("@")[0];
  return localPart ? localPart : null;
}

function readString(metadata: Record<string, unknown>, key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** The signed-in user, or null. Verified with the auth server, so safe for access checks. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  if (isMockAuthEnabled()) {
    const email = (await cookies()).get(MOCK_AUTH_COOKIE)?.value;
    return email ? { id: `mock:${email}`, email, displayName: nameFromEmail(email) } : null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  const metadata = data.user.user_metadata ?? {};
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    displayName:
      readString(metadata, "full_name") ??
      readString(metadata, "name") ??
      nameFromEmail(data.user.email),
  };
}

export type EmailSignInResult = { kind: "email_sent" } | { kind: "signed_in" } | { kind: "error" };

export async function startEmailSignIn(email: string): Promise<EmailSignInResult> {
  if (isMockAuthEnabled()) {
    (await cookies()).set(MOCK_AUTH_COOKIE, email, { httpOnly: true, sameSite: "lax", path: "/" });
    return { kind: "signed_in" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${getSiteUrl()}/auth/callback` },
  });
  return error ? { kind: "error" } : { kind: "email_sent" };
}

/** Returns the Google consent URL to redirect to, or null on failure. */
export async function startGoogleSignIn(): Promise<string | null> {
  if (isMockAuthEnabled()) {
    return null;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${getSiteUrl()}/auth/callback` },
  });
  return error ? null : data.url;
}

/** Exchanges the one-time code from a magic link or Google redirect for a session cookie. */
export async function completeSignIn(code: string): Promise<boolean> {
  if (isMockAuthEnabled()) {
    return false;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return !error;
}

export async function signOutCurrentUser(): Promise<void> {
  if (isMockAuthEnabled()) {
    (await cookies()).delete(MOCK_AUTH_COOKIE);
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
