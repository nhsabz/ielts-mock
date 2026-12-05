import type { Skill } from "@/lib/skills";

/** Accent colours per skill, used on Study pages. Text colours meet WCAG AA on their backgrounds. */
export const SKILL_STYLE: Record<Skill, { badge: string; band: string; ring: string; dot: string }> = {
  listening: {
    badge: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
    band: "from-sky-500/20 via-sky-500/5",
    ring: "hover:border-sky-400 focus-visible:border-sky-500",
    dot: "bg-sky-500",
  },
  reading: {
    badge: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
    band: "from-emerald-500/20 via-emerald-500/5",
    ring: "hover:border-emerald-400 focus-visible:border-emerald-500",
    dot: "bg-emerald-500",
  },
  writing: {
    badge: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
    band: "from-violet-500/20 via-violet-500/5",
    ring: "hover:border-violet-400 focus-visible:border-violet-500",
    dot: "bg-violet-500",
  },
  speaking: {
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
    band: "from-amber-500/20 via-amber-500/5",
    ring: "hover:border-amber-400 focus-visible:border-amber-500",
    dot: "bg-amber-500",
  },
};
