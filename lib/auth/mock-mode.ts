/**
 * Mock auth lets Playwright run sign-in -> onboarding -> dashboard without a
 * real Supabase project or email inbox. It must never run in a deployed app,
 * so turning it on outside `next dev` / tests is a hard error.
 */
export const MOCK_AUTH_COOKIE = "e2e_mock_user";

export function isMockAuthEnabled(): boolean {
  if (process.env.E2E_MOCK_AUTH !== "1") {
    return false;
  }
  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("E2E_MOCK_AUTH must not be enabled in production or on Vercel.");
  }
  return true;
}
