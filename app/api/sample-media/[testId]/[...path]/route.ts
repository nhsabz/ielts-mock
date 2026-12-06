import { readFile } from "node:fs/promises";
import { contentTypeFor } from "@/lib/content/import";
import { sampleMediaFile } from "@/lib/content/samples";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import { parseByteRange } from "@/lib/http/byte-range";

/** Serves sample-test images and audio in mock mode only; real media comes from Supabase Storage. */
export async function GET(request: Request, ctx: RouteContext<"/api/sample-media/[testId]/[...path]">) {
  if (!isMockAuthEnabled()) {
    return new Response("Not found", { status: 404 });
  }
  const { testId, path } = await ctx.params;
  const file = sampleMediaFile(testId, path.join("/"));
  if (!file) {
    return new Response("Not found", { status: 404 });
  }
  let body: Buffer;
  try {
    body = await readFile(file);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers = {
    "Content-Type": contentTypeFor(file),
    "Cache-Control": "private, max-age=3600",
    "Accept-Ranges": "bytes",
  };
  const range = parseByteRange(request.headers.get("range"), body.length);
  if (range === "unsatisfiable") {
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${body.length}` } });
  }
  if (range) {
    return new Response(new Uint8Array(body.subarray(range.start, range.end + 1)), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${range.start}-${range.end}/${body.length}` },
    });
  }
  return new Response(new Uint8Array(body), { headers });
}
