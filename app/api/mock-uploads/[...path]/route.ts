import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { getCurrentUser } from "@/lib/auth/session";
import { mockUpload } from "@/lib/db/uploads";

/** Serves files uploaded in mock mode (e2e tests) to their owner. Real uploads come from Supabase Storage. */
export async function GET(_request: Request, ctx: RouteContext<"/api/mock-uploads/[...path]">) {
  if (!isMockAuthEnabled()) return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new Response("Not found", { status: 404 });
  const { path } = await ctx.params;
  const file = mockUpload(user, path.join("/"));
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Blob([file.bytes.slice()], { type: file.type }), {
    headers: { "Cache-Control": "private, max-age=3600" },
  });
}
