import { Badge } from "@/components/ui/badge";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import type { SpeakingStep } from "@/lib/speaking/steps";

/** The question being answered: plain text for Parts 1 and 3, a cue card for Part 2. */
export function QuestionCard({ t, step }: { t: Dictionary["speaking"]; step: SpeakingStep }) {
  return (
    <div className="flex flex-col gap-3">
      <Badge variant="secondary" className="w-fit">
        {format(t.part, { n: step.partNo })}
      </Badge>
      {step.cueCard ? (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 p-4" data-testid="cue-card">
          <h2 className="text-lg font-semibold leading-snug">{step.cueCard.topic}</h2>
          {step.cueCard.bullets.length > 0 && (
            <>
              <p className="text-sm text-muted-foreground">{t.youShouldSay}</p>
              <ul className="list-disc space-y-1 pl-5">
                {step.cueCard.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </>
          )}
          {step.cueCard.finalLine && <p>{step.cueCard.finalLine}</p>}
        </div>
      ) : (
        <h2 className="text-xl font-semibold leading-snug" data-testid="speaking-question">
          {step.question}
        </h2>
      )}
    </div>
  );
}
