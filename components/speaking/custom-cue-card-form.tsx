"use client";

import { useActionState, useState } from "react";
import { startCustomSpeaking, type CustomCueCardState } from "@/app/attempts/speaking-actions";
import { MicCheck } from "@/components/speaking/mic-check";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Dictionary } from "@/lib/i18n";

/** Type your own Part 2 cue card, check the microphone, then practise it. */
export function CustomCueCardForm({ t }: { t: Dictionary["speaking"] }) {
  const [state, action, pending] = useActionState<CustomCueCardState, FormData>(startCustomSpeaking, {});
  const [micOk, setMicOk] = useState(false);
  const error = state.error ? t.customErrors[state.error] : null;

  return (
    <form action={action} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="cue-topic">{t.topicLabel}</Label>
        <Input id="cue-topic" name="topic" required minLength={10} maxLength={300} placeholder={t.topicPlaceholder} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cue-bullets">{t.bulletsLabel}</Label>
        <Textarea id="cue-bullets" name="bullets" rows={4} placeholder={t.bulletsPlaceholder} aria-describedby="cue-bullets-hint" />
        <p id="cue-bullets-hint" className="text-sm text-muted-foreground">
          {t.bulletsHint}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cue-final">{t.finalLineLabel}</Label>
        <Input id="cue-final" name="finalLine" maxLength={300} placeholder={t.finalLinePlaceholder} />
      </div>
      <MicCheck t={t} confirmed={micOk} onConfirmedChange={setMicOk} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending || !micOk}>
        {t.customStart}
      </Button>
    </form>
  );
}
