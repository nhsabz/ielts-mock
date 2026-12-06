"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { format, type Dictionary } from "@/lib/i18n";
import { sendTutorMessage } from "@/lib/tutor/client";
import type { TutorError } from "@/lib/tutor/events";
import { MAX_MESSAGE_CHARS, type TutorLanguage, type TutorMode } from "@/lib/tutor/schema";
import { MessageList, type ShownMessage } from "./message-list";
import { ModePicker } from "./mode-picker";

type Allowance = { left: number; limit: number } | null;

type Props = {
  t: Dictionary["tutor"];
  /** null for a new chat: the mode and language can still be chosen. */
  conversationId: string | null;
  initialMessages: ShownMessage[];
  mode: TutorMode;
  language: TutorLanguage;
  allowance: Allowance;
};

/** The tutor chat: message list, composer, and (for a new chat) the mode picker. */
export function TutorChat({ t, conversationId: initialId, initialMessages, mode: initialMode, language: initialLanguage, allowance: initialAllowance }: Props) {
  const [conversationId, setConversationId] = useState(initialId);
  const [messages, setMessages] = useState(initialMessages);
  const [mode, setMode] = useState(initialMode);
  const [language, setLanguage] = useState(initialLanguage);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<{ code: TutorError | "failed"; limit?: number } | null>(null);
  const [status, setStatus] = useState("");
  const [allowance, setAllowance] = useState(initialAllowance);
  const inputId = useId();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const outOfMessages = allowance !== null && allowance.left === 0;
  const text = draft.trim();
  const canSend = !streaming && text.length > 0 && draft.length <= MAX_MESSAGE_CHARS && !outOfMessages;

  async function send() {
    if (!canSend) return;
    const userId = `user-${Date.now()}`;
    const replyId = `reply-${Date.now()}`;
    setError(null);
    setStreaming(true);
    setStatus(t.thinking);
    setMessages((list) => [...list, { id: userId, role: "user", content: text }, { id: replyId, role: "assistant", content: "" }]);
    setDraft("");

    const appendToReply = (piece: string) =>
      setMessages((list) => list.map((m) => (m.id === replyId ? { ...m, content: m.content + piece } : m)));
    const input = conversationId ? { conversationId, message: text } : { conversationId: null, mode, language, message: text };
    const result = await sendTutorMessage(input, appendToReply);

    setStreaming(false);
    if (result.kind === "refused" || result.ending === "failed") {
      // Nothing was saved: take the messages back out and give the text back to edit or resend.
      setMessages((list) => list.filter((m) => m.id !== userId && m.id !== replyId));
      setDraft(text);
      setStatus("");
      setError(result.kind === "refused" ? { code: result.error, limit: result.limit } : { code: "failed" });
      if (result.kind === "refused" && result.error === "limit" && allowance) setAllowance({ ...allowance, left: 0 });
      return;
    }
    if (result.ending === "cut_off") {
      setMessages((list) => list.map((m) => (m.id === replyId ? { ...m, cutOff: true } : m)));
    }
    setStatus(t.replyReady);
    if (allowance) setAllowance({ ...allowance, left: Math.max(0, allowance.left - 1) });
    if (!conversationId && result.conversationId) {
      setConversationId(result.conversationId);
      // Give the new chat its own address without reloading the page.
      window.history.replaceState(null, "", `/tutor/${result.conversationId}`);
    }
  }

  const errorText = error
    ? error.code === "limit"
      ? format(t.errors.limit, { limit: error.limit ?? allowance?.limit ?? "" })
      : t.errors[error.code]
    : null;

  return (
    <div className="flex flex-col gap-6">
      {conversationId === null && messages.length === 0 && (
        <ModePicker t={t} mode={mode} language={language} onMode={setMode} onLanguage={setLanguage} />
      )}

      {messages.length > 0 && <MessageList t={t} messages={messages} language={language} streaming={streaming} />}
      <div ref={endRef} />

      <p className="sr-only" role="status">
        {status}
      </p>

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Label htmlFor={inputId}>{t.messageLabel}</Label>
        {messages.length === 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t.examplesLabel}</span>
            {t.examples[mode].map((example) => (
              <button
                key={example}
                type="button"
                className="rounded-full border px-3 py-1 text-left hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setDraft(example)}
              >
                {example}
              </button>
            ))}
          </div>
        )}
        <Textarea
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={t.placeholders[mode]}
          rows={mode === "review" ? 8 : 3}
          className="max-h-96"
          maxLength={MAX_MESSAGE_CHARS}
          aria-describedby={`${inputId}-hint${errorText ? ` ${inputId}-error` : ""}`}
          disabled={outOfMessages}
          data-testid="tutor-input"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span id={`${inputId}-hint`}>
            <span className="hidden sm:inline">{t.sendHint} </span>
            {format(t.charCount, { n: draft.length, max: MAX_MESSAGE_CHARS })}
          </span>
          <span data-testid="tutor-allowance">
            {allowance ? format(t.remaining, { n: allowance.left, limit: allowance.limit }) : t.unlimited}
          </span>
        </div>
        {errorText && (
          <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive" data-testid="tutor-error">
            {errorText}
          </p>
        )}
        <Button type="submit" size="lg" disabled={!canSend} className="self-end">
          {streaming ? t.sending : t.send}
        </Button>
      </form>
    </div>
  );
}
