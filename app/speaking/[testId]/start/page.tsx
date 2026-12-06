import type { Metadata } from "next";
import { Suspense } from "react";
import { TestStart } from "@/components/test-start";

export const metadata: Metadata = { title: "Speaking test" };

export default function SpeakingStartPage({ params }: PageProps<"/speaking/[testId]/start">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <TestStart skill="speaking" params={params} />
      </Suspense>
    </main>
  );
}
