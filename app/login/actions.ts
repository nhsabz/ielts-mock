"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { startEmailSignIn, startGoogleSignIn } from "@/lib/auth/session";

export type LoginState = { status: "idle" | "email_sent" | "invalid_email" | "failed" };

const emailSchema = z.email().max(254);

export async function sendMagicLink(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) {
    return { status: "invalid_email" };
  }

  const result = await startEmailSignIn(parsed.data);
  if (result.kind === "signed_in") {
    redirect("/dashboard");
  }
  return { status: result.kind === "email_sent" ? "email_sent" : "failed" };
}

export async function signInWithGoogle(): Promise<LoginState> {
  const url = await startGoogleSignIn();
  if (!url) {
    return { status: "failed" };
  }
  redirect(url);
}
