import type { Metadata } from "next";
import { Suspense } from "react";
import { TestLibrary } from "@/components/test-library";

export const metadata: Metadata = { title: "Speaking" };

export default function SpeakingLibraryPage({ searchParams }: PageProps<"/speaking">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <TestLibrary skill="speaking" searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
