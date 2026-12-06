import { TUTOR_ERRORS, parseEvents, type TutorError } from "./events";
import { CONVERSATION_HEADER, type TutorLanguage, type TutorMode } from "./schema";

export type SendInput =
  | { conversationId: string; message: string }
  | { conversationId: null; mode: TutorMode; language: TutorLanguage; message: string };

export type SendResult =
  /** Refused before any reply: limit reached, signed out, bad input… */
  | { kind: "refused"; error: TutorError; limit?: number }
  /** The reply stream ended; "failed" means no provider could answer. */
  | { kind: "ended"; ending: "done" | "cut_off" | "failed"; conversationId: string | null };

function errorOf(value: unknown): TutorError {
  const error = (value as { error?: unknown } | null)?.error;
  return (TUTOR_ERRORS as readonly unknown[]).includes(error) ? (error as TutorError) : "invalid";
}

/** Sends one message to /api/tutor and passes the reply text to `onText` as it streams in. */
export async function sendTutorMessage(
  input: SendInput,
  onText: (text: string) => void,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return { kind: "ended", ending: "failed", conversationId: null };
  }

  if (!response.ok || !response.body) {
    const body: unknown = await response.json().catch(() => null);
    const limit = (body as { limit?: unknown } | null)?.limit;
    return { kind: "refused", error: errorOf(body), ...(typeof limit === "number" ? { limit } : {}) };
  }

  const conversationId = response.headers.get(CONVERSATION_HEADER);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let sawText = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = parseEvents(buffer);
      buffer = rest;
      for (const event of events) {
        if (event.type === "text") {
          sawText = true;
          onText(event.text);
        } else {
          return { kind: "ended", ending: event.type, conversationId };
        }
      }
    }
  } catch {
    // The connection dropped; whatever arrived is kept as a cut-off reply.
  }
  return { kind: "ended", ending: sawText ? "cut_off" : "failed", conversationId };
}
