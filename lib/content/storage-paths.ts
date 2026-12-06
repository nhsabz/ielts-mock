/** Private Supabase Storage bucket for test media (images, audio). */
export const CONTENT_BUCKET = "content";

/** Where a test's media file is stored inside the content bucket. */
export function storagePathFor(testId: string, relativePath: string): string {
  return `${testId}/${relativePath.replace(/^\.\//, "")}`;
}
