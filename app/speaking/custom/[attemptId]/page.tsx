import type { Metadata } from "next";
import { Suspense } from "react";
import { SpeakingScreen } from "@/components/speaking/speaking-screen";

export const metadata: Metadata = { title: "Custom cue card" };

export default function CustomSpeakingTestPage({ params }: PageProps<"/speaking/custom/[attemptId]">) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">…</p>}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: Pick<PageProps<"/speaking/custom/[attemptId]">, "params">) {
  const { attemptId } = await params;
  return <SpeakingScreen attemptId={attemptId} testId={null} />;
}
