import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WritingScreen } from "@/components/writing/writing-screen";

export const metadata: Metadata = { title: "Writing test" };

export default function WritingTestPage({ params, searchParams }: PageProps<"/writing/[testId]/test">) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">…</p>}>
      <Screen params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Screen({ params, searchParams }: Pick<PageProps<"/writing/[testId]/test">, "params" | "searchParams">) {
  const { testId } = await params;
  const { attempt } = await searchParams;
  if (typeof attempt !== "string") redirect(`/writing/${testId}/start`);
  return <WritingScreen attemptId={attempt} testId={testId} />;
}
