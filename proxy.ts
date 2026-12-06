import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { MOCK_AUTH_COOKIE, isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { getSupabaseEnv } from "@/lib/env";

const SIGNED_IN_ONLY = [
  "/dashboard",
  "/onboarding",
  "/reading",
  "/listening",
  "/writing",
  "/speaking",
  "/results",
  "/settings",
  "/reports",
  "/tutor",
];
const SIGNED_OUT_ONLY = ["/login"];

function matches(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Refreshes the Supabase session cookie on every request and sends visitors to
 * the right side of the login wall. Pages still check the user themselves;
 * this only saves a round trip.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  let signedIn: boolean;

  if (isMockAuthEnabled()) {
    signedIn = request.cookies.has(MOCK_AUTH_COOKIE);
  } else {
    const { url, publishableKey } = getSupabaseEnv();
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims);
  }

  const { pathname } = request.nextUrl;
  if (!signedIn && matches(pathname, SIGNED_IN_ONLY)) {
    return redirectKeepingCookies(request, response, "/login");
  }
  if (signedIn && matches(pathname, SIGNED_OUT_ONLY)) {
    return redirectKeepingCookies(request, response, "/dashboard");
  }
  return response;
}

function redirectKeepingCookies(request: NextRequest, response: NextResponse, path: string) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  for (const cookie of response.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
