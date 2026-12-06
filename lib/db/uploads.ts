import "server-only";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { CONTENT_BUCKET } from "@/lib/content/storage-paths";
import { sampleMediaUrl } from "@/lib/content/samples";
import { createSupabaseServerClient } from "./supabase-server";

export const USER_UPLOADS_BUCKET = "user-uploads";
// Vercel caps request bodies at 4.5 MB, so uploads stay at 4 MB.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const UPLOAD_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
export type UploadType = keyof typeof UPLOAD_TYPES;

const SIGNED_URL_SECONDS = 60 * 60 * 3;

type MockFile = { ownerId: string; type: string; bytes: Uint8Array };
const globalStore = globalThis as typeof globalThis & { __mockUploads?: Map<string, MockFile> };
function mockUploads(): Map<string, MockFile> {
  globalStore.__mockUploads ??= new Map();
  return globalStore.__mockUploads;
}

export function isUploadType(type: string): type is UploadType {
  return Object.hasOwn(UPLOAD_TYPES, type);
}

/**
 * Stores a custom Task 1 chart in the user's own folder and returns
 * "user-uploads/<user id>/<attempt id>/task1.<ext>".
 */
export async function uploadTaskImage(user: AuthUser, attemptId: string, file: File): Promise<string> {
  if (!isUploadType(file.type) || file.size > MAX_UPLOAD_BYTES) throw new Error("Unsupported image");
  const objectPath = `${user.id}/${attemptId}/task1.${UPLOAD_TYPES[file.type]}`;
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (isMockAuthEnabled()) {
    mockUploads().set(objectPath, { ownerId: user.id, type: file.type, bytes });
  } else {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.storage
      .from(USER_UPLOADS_BUCKET)
      .upload(objectPath, bytes, { contentType: file.type, upsert: true });
    if (error) throw new Error(`Could not upload image: ${error.message}`);
  }
  return `${USER_UPLOADS_BUCKET}/${objectPath}`;
}

/** Mock mode only: the uploaded file if it belongs to this user. */
export function mockUpload(user: AuthUser, objectPath: string): MockFile | null {
  const file = mockUploads().get(objectPath);
  return file && file.ownerId === user.id ? file : null;
}

/** A short-lived URL for an image stored as "<bucket>/<path>", or undefined. */
export async function imageUrlFor(imagePath: string | null | undefined): Promise<string | undefined> {
  if (!imagePath) return undefined;
  const slash = imagePath.indexOf("/");
  const bucket = imagePath.slice(0, slash);
  const objectPath = imagePath.slice(slash + 1);
  if (slash < 0 || (bucket !== CONTENT_BUCKET && bucket !== USER_UPLOADS_BUCKET)) return undefined;

  if (isMockAuthEnabled()) {
    if (bucket === USER_UPLOADS_BUCKET) {
      return `/api/mock-uploads/${objectPath.split("/").map(encodeURIComponent).join("/")}`;
    }
    const [testId, ...rest] = objectPath.split("/");
    return sampleMediaUrl(testId ?? "", rest.join("/"));
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrl(objectPath, SIGNED_URL_SECONDS);
  return data?.signedUrl;
}

/** Mock mode only: an uploaded file by path, for the grading worker (no user check). */
export function mockUploadBytes(objectPath: string): { type: string; bytes: Uint8Array } | null {
  const file = mockUploads().get(objectPath);
  return file ? { type: file.type, bytes: file.bytes } : null;
}
