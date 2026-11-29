import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Skill } from "@/lib/skills";

type Props = {
  skill: Skill;
  name: string;
  description: string;
  practiseLabel: string;
};

export function SkillCard({ skill, name, description, practiseLabel }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className="text-base font-semibold">{name}</h3>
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
