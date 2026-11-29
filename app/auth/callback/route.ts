import { NextResponse, type NextRequest } from "next/server";
import { completeSignIn } from "@/lib/auth/session";

/** Landing point for magic links and Google sign-in. The dashboard sends new users on to onboarding. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const signedIn = code ? await completeSignIn(code) : false;
  const target = signedIn ? "/dashboard" : "/login?error=callback";
  return NextResponse.redirect(new URL(target, request.url));
}
