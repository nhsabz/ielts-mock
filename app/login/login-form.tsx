"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/lib/i18n";
import { sendMagicLink, signInWithGoogle, type LoginState } from "./actions";

const initialState: LoginState = { status: "idle" };

export function LoginForm({ t }: { t: Dictionary["login"] }) {
  const [emailState, emailAction, emailPending] = useActionState(sendMagicLink, initialState);
  const [googleState, googleAction, googlePending] = useActionState(signInWithGoogle, initialState);

  const emailError = emailState.status === "invalid_email" ? t.invalidEmail : null;
  const callbackFailed = useSearchParams().get("error") === "callback";
  const failed =
    emailState.status === "failed" || googleState.status === "failed" || callbackFailed;

  return (
    <div className="flex flex-col gap-6">
      <form action={emailAction} className="flex flex-col gap-3" noValidate>
        <Label htmlFor="email">{t.emailLabel}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "email-error" : undefined}
        />
        {emailError && (
          <p id="email-error" className="text-sm text-destructive">
            {emailError}
          </p>
        )}
        <Button type="submit" size="lg" disabled={emailPending}>
          {emailPending ? t.sending : t.sendLink}
        </Button>
      </form>

      <div role="status" aria-live="polite" className="text-sm">
        {emailState.status === "email_sent" && <p className="font-medium">{t.checkEmail}</p>}
        {failed && <p className="text-destructive">{t.failed}</p>}
      </div>

      <p className="text-center text-sm text-muted-foreground">{t.or}</p>

      <form action={googleAction}>
        <Button type="submit" variant="outline" size="lg" className="w-full" disabled={googlePending}>
          {t.google}
        </Button>
      </form>
    </div>
  );
}
