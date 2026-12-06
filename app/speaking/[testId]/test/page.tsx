import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SpeakingScreen } from "@/components/speaking/speaking-screen";

export const metadata: Metadata = { title: "Speaking test" };

export default function SpeakingTestPage({ params, searchParams }: PageProps<"/speaking/[testId]/test">) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">…</p>}>
      <Screen params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Screen({ params, searchParams }: Pick<PageProps<"/speaking/[testId]/test">, "params" | "searchParams">) {
  const { testId } = await params;
  const { attempt } = await searchParams;
  if (typeof attempt !== "string") redirect(`/speaking/${testId}/start`);
  return <SpeakingScreen attemptId={attempt} testId={testId} />;
}
