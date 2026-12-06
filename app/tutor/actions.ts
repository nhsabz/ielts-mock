"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { deleteConversation } from "@/lib/db/tutor";

/** Deletes one of the student's tutor chats and its messages. */
export async function deleteChat(formData: FormData): Promise<void> {
  const { user } = await requireUser();
  const id = z.uuid().safeParse(formData.get("conversationId"));
  if (id.success) await deleteConversation(user, id.data);
  revalidatePath("/tutor");
  redirect("/tutor");
}
