import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GoalsForm } from "@/components/settings/goals-form";
import { OwnKeyForm } from "@/components/settings/own-key-form";
import { requireUser } from "@/lib/auth/require-user";
import { getOwnKeySettings, ownKeysEnabled } from "@/lib/db/api-keys";
import { getGoals } from "@/lib/db/goals";
import { format } from "@/lib/i18n";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Settings />
      </Suspense>
    </main>
  );
}

async function Settings() {
  const { user, t } = await requireUser();
  const ts = t.settings;
  const enabled = ownKeysEnabled();
  const [current, goals] = await Promise.all([enabled ? getOwnKeySettings(user) : null, getGoals(user)]);

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground underline underline-offset-4">
          {t.common.backToDashboard}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{ts.title}</h1>
      </header>

      <section id="goals" aria-labelledby="goals-heading" className="flex scroll-mt-4 flex-col gap-4 rounded-2xl border p-4">
        <h2 id="goals-heading" className="text-lg font-semibold">
          {ts.goalsHeading}
        </h2>
        <p className="text-sm">{ts.goalsIntro}</p>
        <GoalsForm ts={ts} goals={goals} />
      </section>

      <section aria-labelledby="own-key" className="flex flex-col gap-4 rounded-2xl border p-4">
        <h2 id="own-key" className="text-lg font-semibold">
          {ts.keyHeading}
        </h2>
        <p className="text-sm">{ts.keyIntro}</p>
        <p className="text-sm text-muted-foreground">{ts.keyPrivacy}</p>
        {enabled ? (
          <>
            <p className="rounded-lg bg-muted/60 p-3 text-sm" data-testid="own-key-status">
              {current
                ? format(ts.current, { provider: current.provider === "gemini" ? "Gemini" : "OpenRouter", hint: current.hint })
                : ts.none}
            </p>
            <OwnKeyForm ts={ts} hasKey={current !== null} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{ts.disabled}</p>
        )}
      </section>
    </>
  );
}
