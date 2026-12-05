/**
 * Uploads the study handout PDFs from content-private/study/ to the private
 * "study" bucket. Each lesson in lib/study names its handouts by file name.
 *
 *   pnpm import-study            # uploads every PDF a lesson refers to
 *   pnpm import-study --dry-run  # only checks which files are present
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { listeningLessons } from "../lib/study/lessons/listening.ts";
import { readingLessons } from "../lib/study/lessons/reading.ts";
import { speakingLessons } from "../lib/study/lessons/speaking.ts";
import { writingLessons } from "../lib/study/lessons/writing.ts";

const LESSONS = [...listeningLessons, ...readingLessons, ...writingLessons, ...speakingLessons];

const DIR = "content-private/study";
const BUCKET = "study";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const files = [...new Set(LESSONS.flatMap((l) => l.handouts ?? []))];
  const missing = files.filter((f) => !existsSync(path.join(DIR, f)));
  for (const file of missing) console.error(`✗ missing ${path.join(DIR, file)}`);
  console.log(`${files.length - missing.length} of ${files.length} handout(s) found in ${DIR}.`);
  if (dryRun) return;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
    process.exit(1);
  }
  const client = createClient(url, serviceKey, { auth: { persistSession: false } });
  for (const file of files.filter((f) => !missing.includes(f))) {
    const { error } = await client.storage
      .from(BUCKET)
      .upload(file, readFileSync(path.join(DIR, file)), { upsert: true, contentType: "application/pdf" });
    if (error) throw new Error(`${file}: ${error.message}`);
    console.log(`✓ ${file}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
