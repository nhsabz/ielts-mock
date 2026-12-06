import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TutorChat } from "@/components/tutor/chat";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { serverNow } from "@/lib/dates/server-time";
import { getConversation, listMessages } from "@/lib/db/tutor";
import { format } from "@/lib/i18n";
import { tutorAllowance, tutorOwnKey } from "@/lib/tutor/allowance";
import { deleteChat } from "../actions";

export const metadata: Metadata = { title: "AI tutor chat" };

export default function TutorChatPage({ params }: PageProps<"/tutor/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Chat params={params} />
      </Suspense>
    </main>
  );
}

async function Chat({ params }: Pick<PageProps<"/tutor/[id]">, "params">) {
  const { user, t } = await requireUser();
  const tt = t.tutor;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const conversation = await getConversation(user, id);
  if (!conversation) notFound();
  const [messages, ownKey, now] = await Promise.all([listMessages(user, id), tutorOwnKey(user), serverNow()]);
  const allowance = await tutorAllowance(user, ownKey, new Date(now));

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/tutor" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
          {tt.backToTutor}
        </Link>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="break-words text-xl font-bold tracking-tight">{conversation.title}</h1>
            <p className="text-sm text-muted-foreground">
              {format(tt.chatInfo, { mode: tt.modes[conversation.mode].name, language: tt.languages[conversation.language] })}
            </p>
          </div>
          <form action={deleteChat}>
            <input type="hidden" name="conversationId" value={conversation.id} />
            <Button type="submit" variant="outline" size="sm">
              <Trash2 aria-hidden="true" className="size-4" />
              {tt.deleteChat}
            </Button>
          </form>
        </div>
      </header>

      <TutorChat
        t={tt}
        conversationId={conversation.id}
        initialMessages={messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))}
        mode={conversation.mode}
        language={conversation.language}
        allowance={allowance}
      />

      <p className="text-sm text-muted-foreground">{tt.privacyNote}</p>
    </>
  );
}
