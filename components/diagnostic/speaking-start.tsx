"use client";

import { useState } from "react";
import { startSection } from "@/app/diagnostic/actions";
import { MicCheck } from "@/components/speaking/mic-check";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";

type Props = {
  t: Dictionary["speaking"];
  diagnosticId: string;
  label: string;
  name: string;
};

/** The Speaking section starts recording straight away, so the microphone is checked first. */
export function SpeakingSectionStart({ t, diagnosticId, label, name }: Props) {
  const [micOk, setMicOk] = useState(false);
  return (
    <form action={startSection} className="flex w-full flex-col gap-3">
      <input type="hidden" name="diagnosticId" value={diagnosticId} />
      <input type="hidden" name="section" value="speaking" />
      <MicCheck t={t} confirmed={micOk} onConfirmedChange={setMicOk} />
      <Button type="submit" size="sm" className="self-start" disabled={!micOk} aria-label={`${label}: ${name}`}>
        {label}
      </Button>
    </form>
  );
}
