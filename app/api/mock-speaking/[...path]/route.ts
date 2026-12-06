import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { getCurrentUser } from "@/lib/auth/session";
import { mockRecordingAudio } from "@/lib/db/speaking";

/** Serves Speaking recordings made in mock mode (e2e tests) to their owner. Real ones come from Supabase Storage. */
export async function GET(_request: Request, ctx: RouteContext<"/api/mock-speaking/[...path]">) {
  if (!isMockAuthEnabled()) return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404 });
  const { path } = await ctx.params;
  const bytes = mockRecordingAudio(user, path.join("/"));
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Blob([bytes.slice()], { type: "audio/wav" }), {
    headers: { "Cache-Control": "private, max-age=3600" },
  });
}
