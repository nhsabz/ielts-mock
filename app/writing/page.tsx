import type { Metadata } from "next";
import { Suspense } from "react";
import { TestLibrary } from "@/components/test-library";

export const metadata: Metadata = { title: "Writing" };

export default function WritingLibraryPage({ searchParams }: PageProps<"/writing">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <TestLibrary skill="writing" searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
