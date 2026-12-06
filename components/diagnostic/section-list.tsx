import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { startSection } from "@/app/diagnostic/actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { SpeakingSectionStart } from "./speaking-start";
import { isSubmitted, type SectionStatus } from "@/lib/diagnostic/estimate";
import { DIAGNOSTIC_SECTIONS, type DiagnosticSection } from "@/lib/diagnostic/types";
import type { Dictionary } from "@/lib/i18n";

type Props = {
  t: Dictionary["diagnostic"];
  speakingT: Dictionary["speaking"];
  diagnosticId: string;
  statuses: Record<DiagnosticSection, SectionStatus>;
  /** Result page of each submitted section, if any. */
  resultIds: Partial<Record<DiagnosticSection, string>>;
  next: DiagnosticSection | null;
};

/** The five sections with their status and a button to start, continue or view each. */
export function SectionList({ t, speakingT, diagnosticId, statuses, resultIds, next }: Props) {
  return (
    <ol className="flex flex-col gap-3">
      {DIAGNOSTIC_SECTIONS.map((section, i) => {
        const status = statuses[section];
        const submitted = isSubmitted(status);
        const label = t.sections[section];
        return (
          <li
            key={section}
            className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${section === next ? "border-primary bg-primary/5" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                submitted ? "bg-primary text-primary-foreground" : "bg-muted"
              }`}
            >
              {submitted ? <CheckCircle2 className="size-5" /> : i + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">{label.name}</span>
              <span className="text-sm text-muted-foreground">{label.detail}</span>
            </span>
            <Badge variant={submitted ? "secondary" : "outline"}>{t.status[status]}</Badge>
            {section === "speaking" && status === "todo" ? (
              <SpeakingSectionStart t={speakingT} diagnosticId={diagnosticId} label={t.startSection} name={label.name} />
            ) : (
              <SectionAction t={t} diagnosticId={diagnosticId} section={section} status={status} resultId={resultIds[section]} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function SectionAction({
  t,
  diagnosticId,
  section,
  status,
  resultId,
}: {
  t: Dictionary["diagnostic"];
  diagnosticId: string;
  section: DiagnosticSection;
  status: SectionStatus;
  resultId?: string;
}) {
  const name = t.sections[section].name;
  if (isSubmitted(status)) {
    if (!resultId) return null;
    return (
      <Link href={`/results/${resultId}`} className={buttonVariants({ variant: "ghost", size: "sm" })} aria-label={`${t.viewSection}: ${name}`}>
        {t.viewSection}
      </Link>
    );
  }
  const text = status === "in_progress" ? t.continueSection : t.startSection;
  if (section === "grammar") {
    return (
      <Link href="/diagnostic/grammar" className={buttonVariants({ size: "sm" })} aria-label={`${text}: ${name}`}>
        {text}
      </Link>
    );
  }
  return (
    <form action={startSection}>
      <input type="hidden" name="diagnosticId" value={diagnosticId} />
      <input type="hidden" name="section" value={section} />
      <Button type="submit" size="sm" aria-label={`${text}: ${name}`}>
        {text}
      </Button>
    </form>
  );
}
