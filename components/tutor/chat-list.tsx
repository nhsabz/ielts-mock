import { Trash2 } from "lucide-react";
import Link from "next/link";
import { deleteChat } from "@/app/tutor/actions";
import { Button } from "@/components/ui/button";
import { format, type Dictionary } from "@/lib/i18n";
import type { TutorConversation } from "@/lib/tutor/schema";

type Props = { t: Dictionary["tutor"]; conversations: TutorConversation[] };

/** The student's recent tutor chats, newest first. */
export function ChatList({ t, conversations }: Props) {
  return (
    <section aria-labelledby="chats-heading" className="flex flex-col gap-3">
      <h2 id="chats-heading" className="text-lg font-semibold">
        {t.recentTitle}
      </h2>
      {conversations.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{t.noChats}</p>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="tutor-chats">
          {conversations.map((c) => (
            <li key={c.id} className="flex items-center gap-2 rounded-xl border p-3">
              <Link href={`/tutor/${c.id}`} className="flex min-w-0 flex-1 flex-col underline-offset-4 hover:underline">
                <span className="truncate font-medium">{c.title}</span>
                <span className="text-sm text-muted-foreground">
                  {format(t.chatInfo, { mode: t.modes[c.mode].name, language: t.languages[c.language] })}
                </span>
              </Link>
              <form action={deleteChat}>
                <input type="hidden" name="conversationId" value={c.id} />
                <Button type="submit" variant="ghost" size="icon" aria-label={format(t.deleteChatLabel, { title: c.title })}>
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
