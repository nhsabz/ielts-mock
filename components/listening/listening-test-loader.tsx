"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { ListeningTest } from "@/components/listening/listening-test";

// Browser only: the screen restores answers kept on this device and drives
// the audio element, neither of which exists during server rendering.
const ListeningTestScreen = dynamic(
  () => import("@/components/listening/listening-test").then((m) => m.ListeningTest),
  { ssr: false, loading: () => <p className="p-6 text-muted-foreground">…</p> },
);

export function ListeningTestLoader(props: ComponentProps<typeof ListeningTest>) {
  return <ListeningTestScreen {...props} />;
}
