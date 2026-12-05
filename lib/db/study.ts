import "server-only";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { createSupabaseServerClient } from "./supabase-server";

const STUDY_BUCKET = "study";
const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Short-lived links to a lesson's original handout PDFs, for the signed-in
 * user (storage policies allow signed-in users only). Files that haven't been
 * uploaded yet are left out.
 */
export async function handoutLinks(files: string[]): Promise<string[]> {
  if (files.length === 0 || isMockAuthEnabled()) return [];
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from(STUDY_BUCKET).createSignedUrls(files, SIGNED_URL_SECONDS);
  return (data ?? []).flatMap((item) => (item.signedUrl && !item.error ? [item.signedUrl] : []));
}
