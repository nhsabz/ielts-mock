"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { ReadingTest } from "@/components/reading/reading-test";

// Rendered only in the browser: the screen restores answers kept on this
// device and runs a clock, neither of which exists during server rendering.
const ReadingTestScreen = dynamic(() => import("@/components/reading/reading-test").then((m) => m.ReadingTest), {
  ssr: false,
  loading: () => <p className="p-6 text-muted-foreground">…</p>,
});

export function ReadingTestLoader(props: ComponentProps<typeof ReadingTest>) {
  return <ReadingTestScreen {...props} />;
}
