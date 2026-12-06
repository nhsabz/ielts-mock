import { z } from "zod";

export const TUTOR_MODES = ["explain", "review", "strategy"] as const;
export type TutorMode = (typeof TUTOR_MODES)[number];

export const TUTOR_LANGUAGES = ["en", "bn"] as const;
export type TutorLanguage = (typeof TUTOR_LANGUAGES)[number];

/** Longest message a student may send: room for a pasted Task 2 essay and a question. */
export const MAX_MESSAGE_CHARS = 6000;

/** Earlier messages sent along with each new one, to keep requests small. */
export const HISTORY_MESSAGES = 12;

/** Longest reply kept; anything past this is cut off. */
export const MAX_REPLY_CHARS = 12000;

/** A message to an existing conversation, or the first message of a new one (with its mode and language). */
export const tutorRequestSchema = z.union([
  z.object({
    conversationId: z.uuid(),
    message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
  }),
  z.object({
    conversationId: z.null(),
    mode: z.enum(TUTOR_MODES),
    language: z.enum(TUTOR_LANGUAGES),
    message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
  }),
]);

export type TutorRequest = z.infer<typeof tutorRequestSchema>;

/** Response header with the conversation id, so a new chat's page can move to its own URL. */
export const CONVERSATION_HEADER = "X-Conversation-Id";

export type TutorRole = "user" | "assistant";

export type TutorMessage = { id: string; role: TutorRole; content: string; createdAt: string };

export type TutorConversation = {
  id: string;
  mode: TutorMode;
  language: TutorLanguage;
  title: string;
  updatedAt: string;
};

/** A conversation's title: the start of its first message, on one line. */
export function titleFrom(message: string): string {
  const line = message.replace(/\s+/g, " ").trim();
  return line.length <= 60 ? line : `${line.slice(0, 57).trimEnd()}...`;
}

/** Start of the current UTC day, when the daily message count resets. */
export function startOfUtcDay(now: Date): string {
  const day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  return day.toISOString();
}
