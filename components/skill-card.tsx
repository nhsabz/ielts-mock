import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Skill } from "@/lib/skills";

type Props = {
  skill: Skill;
  name: string;
  description: string;
  practiseLabel: string;
  /** Latest band in this skill, if any. */
  band?: { value: number | null; label: string; none: string };
};

export function SkillCard({ skill, name, description, practiseLabel, band }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold">{name}</h3>
          {band && (
            <span className="flex flex-col items-end" data-testid={`${skill}-latest-band`}>
              <span className="text-2xl font-bold leading-none tabular-nums">
                {band.value === null ? "–" : band.value.toFixed(1)}
              </span>
              <span className="text-xs font-normal text-muted-foreground">{band.value === null ? band.none : band.label}</span>
            </span>
          )}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          href={`/${skill}`}
          className={buttonVariants({ variant: "outline", className: "w-full" })}
          aria-label={`${practiseLabel} ${name}`}
        >
          {practiseLabel}
        </Link>
      </CardContent>
    </Card>
  );
}
