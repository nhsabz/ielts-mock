import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import type { Skill } from "@/lib/skills";

const t = getDictionary("en");

/** Placeholder until each skill's test library is built. */
export function SkillPlaceholder({ skill }: { skill: Skill }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-12">
      <h1 className="text-2xl font-bold tracking-tight">{t.skills[skill].name}</h1>
      <p className="text-muted-foreground">{t.skills.comingSoon}</p>
      <Link href="/dashboard" className="text-sm font-medium underline underline-offset-4">
        {t.common.backToDashboard}
      </Link>
    </main>
  );
}
