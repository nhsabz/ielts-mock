import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/db/profiles";
import {
  addMessage,
  createConversation,
  deleteConversation,
  getConversation,
  listMessages,
} from "@/lib/db/tutor";
import { TUTOR_TIMEOUT_MS, chainFor, mockChain } from "@/lib/grading/config";
import { tutorMessages, tutorSystemPrompt } from "@/lib/grading/prompts/tutor";
import { tutorAllowance, tutorOwnKey } from "@/lib/tutor/allowance";
import { encodeEvent, type TutorError } from "@/lib/tutor/events";
import { loadTutorContext } from "@/lib/tutor/load";
import {
  CONVERSATION_HEADER,
  HISTORY_MESSAGES,
  MAX_REPLY_CHARS,
  titleFrom,
  tutorRequestSchema,
} from "@/lib/tutor/schema";
import { streamWithFallback } from "@/lib/tutor/stream";

// Free models can be slow to start; Vercel Hobby allows up to 60s.
export const maxDuration = 60;

function fail(error: TutorError, status: number, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error, ...extra }, { status });
}

/**
 * Sends one message to the AI tutor and streams the reply back as JSON lines
 * (see lib/tutor/events.ts). Both messages are saved once the reply ends.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("signed_out", 401);
  const profile = await getProfile(user.id);
  if (!profile) return fail("signed_out", 401);

  const parsed = tutorRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("invalid", 400);
  const input = parsed.data;

  const ownKey = await tutorOwnKey(user);
  const allowance = await tutorAllowance(user, ownKey, new Date());
  if (allowance && allowance.left === 0) return fail("limit", 429, { limit: allowance.limit });

  const existing = input.conversationId ? await getConversation(user, input.conversationId) : null;
  const settings = existing ?? (input.conversationId === null ? { mode: input.mode, language: input.language } : null);
  if (!settings) return fail("not_found", 404);
  const { mode, language } = settings;

  const chain = (isMockAuthEnabled() ? mockChain() : chainFor(ownKey)).map((p) => ({ ...p, timeoutMs: TUTOR_TIMEOUT_MS }));
  if (chain.length === 0) return fail("unavailable", 503);

  const [history, context] = await Promise.all([
    existing ? listMessages(user, existing.id, HISTORY_MESSAGES) : [],
    loadTutorContext(user, profile, Date.now()),
  ]);
  const messages = tutorMessages(tutorSystemPrompt(mode, language, context), history, input.message);
  const conversationId = existing?.id ?? (await createConversation(user, { mode, language, title: titleFrom(input.message) }));

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: string) => {
        try {
          controller.enqueue(encoder.encode(line));
        } catch {
          // The student left the page; the reply is still saved below.
        }
      };
      let reply = "";
      const outcome = await streamWithFallback({
        chain,
        messages,
        maxChars: MAX_REPLY_CHARS,
        onText: (text) => {
          reply += text;
          send(encodeEvent({ type: "text", text }));
        },
        log: (line) => console.info(line),
      });

      try {
        if (outcome.status === "failed") {
          console.warn(`tutor: every provider failed: ${outcome.attempts.map((a) => `${a.provider} ${a.kind}`).join(", ")}`);
          if (!existing) await deleteConversation(user, conversationId);
          send(encodeEvent({ type: "failed" }));
        } else {
          console.info(`tutor: reply by ${outcome.provider} (${outcome.model})${outcome.status === "cut_off" ? ", cut off" : ""}`);
          await addMessage(user, conversationId, { role: "user", content: input.message });
          await addMessage(user, conversationId, { role: "assistant", content: reply, provider: outcome.provider, model: outcome.model });
          send(encodeEvent({ type: outcome.status }));
        }
      } catch (error) {
        console.error(`tutor: saving the chat failed: ${(error as Error).message}`);
        send(encodeEvent({ type: "failed" }));
      }
      try {
        controller.close();
      } catch {
        // Already closed by a disconnect.
      }
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      [CONVERSATION_HEADER]: conversationId,
    },
  });
}
