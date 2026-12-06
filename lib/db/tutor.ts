import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import {
  TUTOR_LANGUAGES,
  TUTOR_MODES,
  type TutorConversation,
  type TutorLanguage,
  type TutorMessage,
  type TutorMode,
  type TutorRole,
} from "@/lib/tutor/schema";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

/**
 * Tutor conversations and messages. Read with the user's session (row-level
 * security); written with the service role, always scoped to the user.
 */

const conversationRowSchema = z.object({
  id: z.string(),
  mode: z.enum(TUTOR_MODES),
  language: z.enum(TUTOR_LANGUAGES),
  title: z.string(),
  updated_at: z.string(),
});

const messageRowSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  created_at: z.string(),
});

function toConversation(row: z.infer<typeof conversationRowSchema>): TutorConversation {
  return { id: row.id, mode: row.mode, language: row.language, title: row.title, updatedAt: row.updated_at };
}

function toMessage(row: z.infer<typeof messageRowSchema>): TutorMessage {
  return { id: row.id, role: row.role, content: row.content, createdAt: row.created_at };
}

// ---- Mock store (Playwright) ----
type MockConversation = TutorConversation & { userId: string };
type MockMessage = TutorMessage & { userId: string; conversationId: string };
const globalStore = globalThis as typeof globalThis & {
  __mockTutorConversations?: Map<string, MockConversation>;
  __mockTutorMessages?: MockMessage[];
};
function mockConversations(): Map<string, MockConversation> {
  globalStore.__mockTutorConversations ??= new Map();
  return globalStore.__mockTutorConversations;
}
function mockMessages(): MockMessage[] {
  globalStore.__mockTutorMessages ??= [];
  return globalStore.__mockTutorMessages;
}

function publicConversation(c: MockConversation): TutorConversation {
  return { id: c.id, mode: c.mode, language: c.language, title: c.title, updatedAt: c.updatedAt };
}

// ---- Reads ----

export async function listConversations(user: AuthUser, limit = 20): Promise<TutorConversation[]> {
  if (isMockAuthEnabled()) {
    return [...mockConversations().values()]
      .filter((c) => c.userId === user.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)
      .map(publicConversation);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tutor_conversations")
    .select("id, mode, language, title, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load tutor chats: ${error.message}`);
  return z.array(conversationRowSchema).parse(data).map(toConversation);
}

export async function getConversation(user: AuthUser, id: string): Promise<TutorConversation | null> {
  if (isMockAuthEnabled()) {
    const found = mockConversations().get(id);
    if (!found || found.userId !== user.id) return null;
    return publicConversation(found);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tutor_conversations")
    .select("id, mode, language, title, updated_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the tutor chat: ${error.message}`);
  return data ? toConversation(conversationRowSchema.parse(data)) : null;
}

/** Messages of one conversation, oldest first. `limit` keeps the newest ones. */
export async function listMessages(user: AuthUser, conversationId: string, limit = 200): Promise<TutorMessage[]> {
  if (isMockAuthEnabled()) {
    return mockMessages()
      .filter((m) => m.userId === user.id && m.conversationId === conversationId)
      .slice(-limit)
      .map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt }));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tutor_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load tutor messages: ${error.message}`);
  return z.array(messageRowSchema).parse(data).map(toMessage).reverse();
}

/** The student's own messages since `since`, for the daily limit. */
export async function countUserMessagesSince(user: AuthUser, since: string): Promise<number> {
  if (isMockAuthEnabled()) {
    return mockMessages().filter((m) => m.userId === user.id && m.role === "user" && m.createdAt >= since).length;
  }
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("tutor_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("role", "user")
    .gte("created_at", since);
  if (error) throw new Error(`Could not count tutor messages: ${error.message}`);
  return count ?? 0;
}

// ---- Writes (service role, scoped to the user) ----

export async function createConversation(
  user: AuthUser,
  input: { mode: TutorMode; language: TutorLanguage; title: string },
): Promise<string> {
  if (isMockAuthEnabled()) {
    const id = randomUUID();
    mockConversations().set(id, { id, userId: user.id, ...input, updatedAt: new Date().toISOString() });
    return id;
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("tutor_conversations")
    .insert({ user_id: user.id, mode: input.mode, language: input.language, title: input.title })
    .select("id")
    .single();
  if (error) throw new Error(`Could not start a tutor chat: ${error.message}`);
  return z.object({ id: z.string() }).parse(data).id;
}

export async function addMessage(
  user: AuthUser,
  conversationId: string,
  message: { role: TutorRole; content: string; provider?: string; model?: string },
): Promise<void> {
  const createdAt = new Date().toISOString();
  if (isMockAuthEnabled()) {
    mockMessages().push({ id: randomUUID(), userId: user.id, conversationId, role: message.role, content: message.content, createdAt });
    const conversation = mockConversations().get(conversationId);
    if (conversation) conversation.updatedAt = createdAt;
    return;
  }
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("tutor_messages").insert({
    conversation_id: conversationId,
    user_id: user.id,
    role: message.role,
    content: message.content,
    provider: message.provider ?? null,
    model: message.model ?? null,
  });
  if (error) throw new Error(`Could not save the tutor message: ${error.message}`);
  // Touching the row bumps updated_at (trigger), so the chat moves to the top of the list.
  await admin.from("tutor_conversations").update({ updated_at: createdAt }).eq("id", conversationId).eq("user_id", user.id);
}

export async function deleteConversation(user: AuthUser, id: string): Promise<boolean> {
  if (isMockAuthEnabled()) {
    const found = mockConversations().get(id);
    if (!found || found.userId !== user.id) return false;
    mockConversations().delete(id);
    globalStore.__mockTutorMessages = mockMessages().filter((m) => m.conversationId !== id);
    return true;
  }
  const { error } = await createSupabaseAdminClient().from("tutor_conversations").delete().eq("id", id).eq("user_id", user.id);
  return !error;
}
