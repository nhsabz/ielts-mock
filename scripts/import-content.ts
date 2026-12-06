/**
 * Validates test content and imports it into Supabase.
 *
 *   pnpm import-content                       # imports content-private/
 *   pnpm import-content --dir content/samples # imports the committed samples
 *   pnpm import-content --dry-run             # only validates, changes nothing
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (read from
 * .env.local). Runs with Node's built-in TypeScript support, so imports use
 * relative .ts paths instead of the "@/" alias.
 */
import { existsSync } from "node:fs";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  importDeck,
  importDiagnosticSet,
  importTest,
  loadContentDir,
  type DeckImportClient,
  type DiagnosticImportClient,
  type ImportClient,
  type ImportFs,
} from "../lib/content/import.ts";

const nodeFs: ImportFs = {
  async listJsonFiles(rootDir) {
    const entries = await readdir(rootDir, { recursive: true, withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => path.join(entry.parentPath, entry.name));
  },
  readText: (filePath) => readFile(filePath, "utf8"),
  readBytes: async (filePath) => new Uint8Array(await readFile(filePath)),
  async exists(filePath) {
    try {
      await access(filePath);
      return true;
    } catch {
      return false;
    }
  },
};

function parseArgs(argv: string[]) {
  const dirIndex = argv.indexOf("--dir");
  return {
    dir: dirIndex >= 0 && argv[dirIndex + 1] ? argv[dirIndex + 1] : "content-private",
    dryRun: argv.includes("--dry-run"),
  };
}

async function main() {
  const { dir, dryRun } = parseArgs(process.argv.slice(2));
  if (existsSync(".env.local")) {
    process.loadEnvFile(".env.local");
  }

  if (!existsSync(dir)) {
    console.error(`Folder not found: ${dir}`);
    process.exit(1);
  }

  const { tests, diagnostics, decks, problems } = await loadContentDir(dir, nodeFs);
  for (const { file, problems: list } of problems) {
    console.error(`✗ ${file}`);
    for (const problem of list) console.error(`    ${problem}`);
  }
  console.log(
    `${tests.length} valid test(s), ${diagnostics.length} diagnostic set(s), ${decks.length} vocabulary deck(s), ${problems.length} file(s) with problems in ${dir}.`,
  );

  if (problems.length > 0) {
    console.error("Nothing was imported. Fix the problems above and run again.");
    process.exit(1);
  }
  if (dryRun) {
    console.log("Dry run: nothing was imported.");
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
    process.exit(1);
  }

  const client = createClient(url, serviceKey, { auth: { persistSession: false } }) as unknown as ImportClient;
  for (const loaded of tests) {
    await importTest(loaded, client, nodeFs);
    console.log(`✓ ${loaded.test.id} (${loaded.test.skill}) from ${loaded.file}`);
  }
  // Sets reference tests by id, so they go in after the tests.
  for (const loaded of diagnostics) {
    await importDiagnosticSet(loaded, client as unknown as DiagnosticImportClient);
    console.log(`✓ ${loaded.set.id} (diagnostic) from ${loaded.file}`);
  }
  for (const loaded of decks) {
    await importDeck(loaded, client as unknown as DeckImportClient);
    console.log(`✓ ${loaded.deck.id} (vocabulary, ${loaded.deck.words.length} words) from ${loaded.file}`);
  }
  console.log(`Imported ${tests.length} test(s), ${diagnostics.length} diagnostic set(s) and ${decks.length} vocabulary deck(s).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
