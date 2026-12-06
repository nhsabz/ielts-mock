import Link from "next/link";
import {
  BookOpenIcon,
  CalendarCheckIcon,
  CompassIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  LayersIcon,
  MessageCircleIcon,
  MicIcon,
  PenLineIcon,
  TrendingUpIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import type { Skill } from "@/lib/skills";

const SKILL_ICONS: Record<Skill, LucideIcon> = {
  reading: BookOpenIcon,
  listening: HeadphonesIcon,
  writing: PenLineIcon,
  speaking: MicIcon,
};
const SKILLS: Skill[] = ["reading", "listening", "writing", "speaking"];

function SectionHeading({ id, title, intro }: { id: string; title: string; intro?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 id={id} className="text-2xl font-bold tracking-tight">
        {title}
      </h2>
      {intro && <p className="text-muted-foreground">{intro}</p>}
    </div>
  );
}

function IconBadge({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
      <Icon aria-hidden className="size-5" />
    </span>
  );
}

export function SkillsSection({ t }: { t: Dictionary }) {
  return (
    <section aria-labelledby="skills" className="flex flex-col gap-6">
      <SectionHeading id="skills" title={t.landing.skillsTitle} intro={t.landing.skillsIntro} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SKILLS.map((skill) => (
          <li key={skill}>
            <Link
              href={`/${skill}`}
              className="flex h-full flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <IconBadge icon={SKILL_ICONS[skill]} />
              <h3 className="font-semibold">{t.skills[skill].name}</h3>
              <p className="text-sm text-muted-foreground">{t.landing.skillsAll[skill]}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StepsSection({ t }: { t: Dictionary }) {
  const steps = [
    { key: "level", icon: CompassIcon },
    { key: "plan", icon: CalendarCheckIcon },
    { key: "fix", icon: WrenchIcon },
  ] as const;
  return (
    <section aria-labelledby="steps" className="flex flex-col gap-6">
      <SectionHeading id="steps" title={t.landing.stepsTitle} />
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map(({ key, icon }, i) => (
          <li key={key} className="flex gap-3 rounded-2xl border p-4">
            <IconBadge icon={icon} />
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold">
                <span className="text-muted-foreground">{i + 1}. </span>
                {t.landing.steps[key].title}
              </h3>
              <p className="text-sm text-muted-foreground">{t.landing.steps[key].text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function FeaturesSection({ t }: { t: Dictionary }) {
  const features = [
    { key: "tutor", icon: MessageCircleIcon },
    { key: "vocab", icon: LayersIcon },
    { key: "lessons", icon: GraduationCapIcon },
    { key: "reports", icon: TrendingUpIcon },
  ] as const;
  return (
    <section aria-labelledby="features" className="flex flex-col gap-6">
      <SectionHeading id="features" title={t.landing.featuresTitle} />
      <ul className="grid gap-4 sm:grid-cols-2">
        {features.map(({ key, icon }) => (
          <li key={key} className="flex gap-3 rounded-2xl border p-4">
            <IconBadge icon={icon} />
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold">{t.landing.features[key].title}</h3>
              <p className="text-sm text-muted-foreground">{t.landing.features[key].text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FaqSection({ t }: { t: Dictionary }) {
  const keys = ["free", "official", "privacy", "testType"] as const;
  return (
    <section aria-labelledby="faq" className="flex flex-col gap-6">
      <SectionHeading id="faq" title={t.landing.faqTitle} />
      <div className="flex flex-col divide-y rounded-2xl border">
        {keys.map((key) => (
          <details key={key} className="group p-4">
            <summary className="flex min-h-6 cursor-pointer list-none items-center justify-between gap-3 font-medium">
              {t.landing.faq[key].q}
              <span aria-hidden className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-2 text-sm text-muted-foreground">{t.landing.faq[key].a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
