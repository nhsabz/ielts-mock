import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { getDiagnosticSet, getLatestDiagnostic } from "@/lib/db/diagnostic";
import { format } from "@/lib/i18n";
import { submitGrammar } from "../actions";

export const metadata: Metadata = { title: "Grammar and vocabulary" };

export default function GrammarPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Grammar />
      </Suspense>
    </main>
  );
}

async function Grammar() {
  const { user, t } = await requireUser();
  const d = t.diagnostic;
  const diagnostic = await getLatestDiagnostic(user);
  if (!diagnostic || diagnostic.completedAt || diagnostic.grammar) redirect("/diagnostic");
  const set = await getDiagnosticSet(diagnostic.setId);
  if (!set) redirect("/diagnostic?error=unavailable");

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/diagnostic" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {d.title}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{d.sections.grammar.name}</h1>
        <p className="text-muted-foreground">{d.grammarInstructions}</p>
      </header>
      <form action={submitGrammar} className="flex flex-col gap-4">
        <input type="hidden" name="diagnosticId" value={diagnostic.id} />
        {/* Only the question text and options: the answers never leave the server. */}
        {set.grammar.map((q) => (
          <fieldset key={q.number} className="flex flex-col gap-3 rounded-2xl border p-4">
            <legend className="sr-only">{format(d.question, { n: q.number })}</legend>
            <p className="font-medium">
              <span className="mr-2 text-muted-foreground" aria-hidden="true">
                {q.number}.
              </span>
              {q.text}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {q.options.map((o) => (
                <label
                  key={o.key}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                >
                  <input type="radio" name={`q${q.number}`} value={o.key} className="size-4 accent-primary" />
                  <span className="font-semibold">{o.key}</span>
                  <span>{o.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <Button type="submit" size="lg" className="self-start">
          {d.submitGrammar}
        </Button>
      </form>
    </>
  );
}
