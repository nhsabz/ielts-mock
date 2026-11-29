import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/db/profiles";
import { getDictionary } from "@/lib/i18n";
import { OnboardingForm } from "./onboarding-form";

const t = getDictionary("en");

export const metadata: Metadata = { title: t.onboarding.title };

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold">{t.onboarding.title}</h1>
          </CardTitle>
          <CardDescription>{t.onboarding.intro}</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<p className="text-sm text-muted-foreground">…</p>}>
            <OnboardingGate />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

/** Only users without a profile see the form; everyone else goes to the dashboard. */
async function OnboardingGate() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (await getProfile(user.id)) {
    redirect("/dashboard");
  }
  return <OnboardingForm t={t.onboarding} />;
}
