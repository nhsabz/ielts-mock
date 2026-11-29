import type { Metadata } from "next";
import { Suspense } from "react";
import { WritingScreen } from "@/components/writing/writing-screen";

export const metadata: Metadata = { title: "Custom Writing question" };

export default function CustomWritingPage({ params }: PageProps<"/writing/custom/[attemptId]">) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">…</p>}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: Pick<PageProps<"/writing/custom/[attemptId]">, "params">) {
  const { attemptId } = await params;
  return <WritingScreen attemptId={attemptId} testId={null} />;
}
