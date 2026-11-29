"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { WritingTest } from "@/components/writing/writing-test";

// Browser only: restores essays kept on this device and runs a clock.
const WritingTestScreen = dynamic(() => import("@/components/writing/writing-test").then((m) => m.WritingTest), {
  ssr: false,
  loading: () => <p className="p-6 text-muted-foreground">…</p>,
});

export function WritingTestLoader(props: ComponentProps<typeof WritingTest>) {
  return <WritingTestScreen {...props} />;
}
