import { MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TutorChat } from "@/components/tutor/chat";
import { ChatList } from "@/components/tutor/chat-list";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { listConversations } from "@/lib/db/tutor";
import { tutorAllowance, tutorOwnKey } from "@/lib/tutor/allowance";

export const metadata: Metadata = { title: "AI tutor" };

export default function TutorPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Tutor />
      </Suspense>
    </main>
  );
}

async function Tutor() {
  const { user, profile, t } = await requireUser();
  const tt = t.tutor;
  const [conversations, ownKey, now] = await Promise.all([listConversations(user), tutorOwnKey(user), serverNow()]);
  const allowance = await tutorAllowance(user, ownKey, new Date(now));

  return (
    <>
      <header className="flex flex-col gap-3 rounded-3xl border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6">
        <Link href="/dashboard" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t.common.backToDashboard}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <MessagesSquare aria-hidden="true" className="size-6 text-primary" />
          {tt.title}
        </h1>
        <p className="text-muted-foreground">{tt.intro}</p>
      </header>

      <section aria-labelledby="new-chat-heading" className="flex flex-col gap-4 rounded-2xl border p-4 sm:p-6">
        <h2 id="new-chat-heading" className="text-lg font-semibold">
          {tt.newChat}
        </h2>
        <TutorChat t={tt} conversationId={null} initialMessages={[]} mode="explain" language={profile.language} allowance={allowance} />
      </section>

      <ChatList t={tt} conversations={conversations} />

      <p className="text-sm text-muted-foreground">{tt.privacyNote}</p>
    </>
  );
}
