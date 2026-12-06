import Link from "next/link";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { FeedbackPreview } from "@/components/landing/feedback-preview";
import { FaqSection, FeaturesSection, SkillsSection, StepsSection } from "@/components/landing/landing-sections";
import { buttonVariants } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n";

const t = getDictionary("en");
const tBn = getDictionary("bn");

export default function LandingPage() {
  const l = t.landing;
  const badges = [l.badges.free, l.badges.noAds, l.badges.bangla, l.badges.noCard];

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="text-lg font-bold tracking-tight">
            {t.common.appName}
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "outline", size: "sm" })}>
            {l.signIn}
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 py-10 sm:py-14">
        <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{l.headline}</h1>
            <p className="text-lg text-muted-foreground">{l.intro}</p>
            <p lang="bn" className="text-muted-foreground">
              {tBn.common.tagline}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/login" className={buttonVariants({ size: "lg" })}>
                {l.getStarted}
                <ArrowRightIcon aria-hidden />
              </Link>
              <Link href="/demo" className={buttonVariants({ size: "lg", variant: "outline" })}>
                {l.tryDemo}
              </Link>
              <Link href="/study" className={buttonVariants({ size: "lg", variant: "ghost" })}>
                {t.study.dashboardLink}
              </Link>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
              {badges.map((badge) => (
                <li key={badge} className="flex items-center gap-1.5">
                  <CheckIcon aria-hidden className="size-4 text-primary" />
                  {badge}
                </li>
              ))}
            </ul>
          </div>
          <FeedbackPreview t={t} />
        </section>

        <SkillsSection t={t} />
        <StepsSection t={t} />

        <section aria-labelledby="demo" className="flex flex-col gap-4 rounded-2xl bg-muted/50 p-5 sm:p-8">
          <h2 id="demo" className="text-2xl font-bold tracking-tight">
            {l.demoTitle}
          </h2>
          <p className="max-w-2xl text-muted-foreground">{l.demoText}</p>
          <Link href="/demo" className={buttonVariants({ className: "w-fit" })}>
            {l.demoCta}
            <ArrowRightIcon aria-hidden />
          </Link>
        </section>

        <FeaturesSection t={t} />
        <FaqSection t={t} />

        <section
          aria-labelledby="final"
          className="flex flex-col items-start gap-3 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8"
        >
          <h2 id="final" className="text-2xl font-bold tracking-tight">
            {l.finalTitle}
          </h2>
          <p className="opacity-90">{l.finalText}</p>
          <Link href="/login" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            {l.getStarted}
          </Link>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-6 text-xs text-muted-foreground">
          <p>{t.common.estimateNote}</p>
          <p>{l.notAffiliated}</p>
        </div>
      </footer>
    </div>
  );
}
