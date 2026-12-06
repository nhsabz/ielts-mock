import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n";

const t = getDictionary("en");
const tBn = getDictionary("bn");

export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-12">
      <p className="text-sm font-medium text-muted-foreground">{t.common.appName}</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.landing.headline}</h1>
      <p className="text-lg text-muted-foreground">{t.landing.intro}</p>
      <p lang="bn" className="text-muted-foreground">
        {tBn.common.tagline}
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/login" className={buttonVariants({ size: "lg" })}>
          {t.landing.getStarted}
        </Link>
        <Link href="/study" className={buttonVariants({ size: "lg", variant: "outline" })}>
          {t.study.dashboardLink}
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">{t.common.estimateNote}</p>
    </main>
  );
}
