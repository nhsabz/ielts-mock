import { readFile } from "node:fs/promises";
import { contentTypeFor } from "@/lib/content/import";
import { sampleMediaFile } from "@/lib/content/samples";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";

/** Serves sample-test images and audio in mock mode only; real media comes from Supabase Storage. */
export async function GET(_request: Request, ctx: RouteContext<"/api/sample-media/[testId]/[...path]">) {
  if (!isMockAuthEnabled()) {
    return new Response("Not found", { status: 404 });
  }
  const { testId, path } = await ctx.params;
  const file = sampleMediaFile(testId, path.join("/"));
  if (!file) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const body = await readFile(file);
    return new Response(body, { headers: { "Content-Type": contentTypeFor(file), "Cache-Control": "private, max-age=3600" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
