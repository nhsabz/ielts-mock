import type { Metadata } from "next";
import { Suspense } from "react";
import { TestStart } from "@/components/test-start";

export const metadata: Metadata = { title: "Listening test" };

export default function ListeningStartPage({ params }: PageProps<"/listening/[testId]/start">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <TestStart skill="listening" params={params} />
      </Suspense>
    </main>
  );
}
