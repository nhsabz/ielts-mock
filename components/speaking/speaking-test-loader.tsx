"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { SpeakingTest } from "@/components/speaking/speaking-test";

// Browser only: the screen uses the microphone, speech synthesis and audio decoding.
const SpeakingTestScreen = dynamic(() => import("@/components/speaking/speaking-test").then((m) => m.SpeakingTest), {
  ssr: false,
  loading: () => <p className="p-6 text-muted-foreground">…</p>,
});

export function SpeakingTestLoader(props: ComponentProps<typeof SpeakingTest>) {
  return <SpeakingTestScreen {...props} />;
}
