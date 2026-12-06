import { Compass } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { findOpenDiagnosticForAttempt } from "@/lib/db/diagnostic";

/** On a section's result page: a way back to the diagnostic, which is still in progress. */
export async function ContinueDiagnosticBanner({ attemptId }: { attemptId: string }) {
  const { user, t } = await requireUser();
  const diagnostic = await findOpenDiagnosticForAttempt(user, attemptId);
  if (!diagnostic) return null;
  return (
    <aside className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary bg-primary/5 p-4">
      <Compass aria-hidden="true" className="size-5 text-primary" />
      <p className="flex-1 text-sm font-medium">{t.diagnostic.continueBanner}</p>
      <Link href="/diagnostic" className={buttonVariants({ size: "sm" })}>
        {t.diagnostic.continueLink}
      </Link>
    </aside>
  );
}
