import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import { TypingTest } from "@/components/typing/typing-test";
import { getDictionary } from "@/lib/i18n";

const t = getDictionary("en");
const tBn = getDictionary("bn");

export const metadata: Metadata = { title: t.typing.title, description: t.typing.intro };

/** Public typing speed test for the computer-delivered Writing test. Nothing is saved. */
export default function TypingPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/dashboard" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon aria-hidden className="size-4" />
        {t.common.backToDashboard}
      </Link>

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.typing.title}</h1>
        <p className="text-muted-foreground">{t.typing.intro}</p>
        <p lang="bn" className="text-sm text-muted-foreground">
          {tBn.typing.intro}
        </p>
      </header>

      <TypingTest t={t.typing} />

      <aside className="flex flex-col gap-2 rounded-xl border p-4 text-sm">
        <p>{t.typing.morePractice}</p>
        <a
          href="https://monkeytype.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit items-center gap-1 font-medium text-primary underline underline-offset-4"
        >
          {t.typing.monkeytype}
          <ExternalLinkIcon aria-hidden className="size-4" />
          <span className="sr-only">{t.typing.opensInNewTab}</span>
        </a>
        <p className="text-muted-foreground">{t.typing.paperNote}</p>
      </aside>
    </main>
  );
}
