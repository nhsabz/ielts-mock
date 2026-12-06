import { Bot, User } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import type { TutorLanguage, TutorRole } from "@/lib/tutor/schema";

export type ShownMessage = { id: string; role: TutorRole; content: string; cutOff?: boolean };

type Props = { t: Dictionary["tutor"]; messages: ShownMessage[]; language: TutorLanguage; streaming: boolean };

/** The conversation, oldest first. Replies are plain text, so line breaks are kept as written. */
export function MessageList({ t, messages, language, streaming }: Props) {
  return (
    <ol className="flex flex-col gap-4" aria-label={t.title}>
      {messages.map((m, i) => {
        const mine = m.role === "user";
        const waiting = streaming && !mine && i === messages.length - 1 && m.content === "";
        return (
          <li
            key={m.id}
            className={`flex gap-3 ${mine ? "flex-row-reverse" : ""}`}
            data-testid={mine ? "tutor-user-message" : "tutor-reply"}
          >
            <span
              aria-hidden="true"
              className={`flex size-8 shrink-0 items-center justify-center rounded-full ${mine ? "bg-muted" : "bg-primary text-primary-foreground"}`}
            >
              {mine ? <User className="size-4" /> : <Bot className="size-4" />}
            </span>
            <div
              className={`flex min-w-0 max-w-[85%] flex-col gap-1 rounded-2xl px-4 py-3 ${mine ? "bg-muted" : "border bg-card"}`}
            >
              <span className="sr-only">{mine ? t.you : t.tutor}:</span>
              {waiting ? (
                <p className="animate-pulse text-muted-foreground">{t.thinking}</p>
              ) : (
                <p className="whitespace-pre-wrap break-words" lang={!mine && language === "bn" ? "bn" : undefined}>
                  {m.content}
                </p>
              )}
              {m.cutOff && <p className="text-sm text-amber-700 dark:text-amber-400">{t.cutOff}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
