import type { Metadata } from "next";
import Link from "next/link";
import { Keyboard } from "lucide-react";
import { Suspense } from "react";
import { TestLibrary } from "@/components/test-library";
import { getDictionary } from "@/lib/i18n";

const t = getDictionary("en");

export const metadata: Metadata = { title: "Writing" };

export default function WritingLibraryPage({ searchParams }: PageProps<"/writing">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <TestLibrary skill="writing" searchParams={searchParams} />
      </Suspense>
      <Link
        href="/typing"
        className="flex items-center gap-3 rounded-xl border p-3 text-sm outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Keyboard aria-hidden className="size-5 shrink-0 text-primary" />
        <span className="flex flex-col">
          <span className="font-medium">{t.typing.title}</span>
          <span className="text-muted-foreground">{t.typing.dashboardHint}</span>
        </span>
      </Link>
    </main>
  );
}
