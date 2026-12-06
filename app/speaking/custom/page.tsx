import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CustomCueCardForm } from "@/components/speaking/custom-cue-card-form";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = { title: "Custom cue card" };

export default function CustomCueCardPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <CustomCueCard />
      </Suspense>
    </main>
  );
}

async function CustomCueCard() {
  const { t } = await requireUser();
  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/speaking" className="text-sm text-muted-foreground underline underline-offset-4">
          {t.skills.speaking.name}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{t.speaking.customHeading}</h1>
        <p className="text-muted-foreground">{t.speaking.customIntro}</p>
      </header>
      <CustomCueCardForm t={t.speaking} />
    </>
  );
}
