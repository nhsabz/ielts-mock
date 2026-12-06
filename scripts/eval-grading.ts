/**
 * Measures how close AI Writing grades are to examiner bands.
 *
 *   pnpm eval-grading                          # eval/essays/, every configured provider
 *   pnpm eval-grading --dir eval/samples       # the 2 committed sample essays
 *   pnpm eval-grading --providers gemini,zai   # only these providers
 *   pnpm eval-grading --limit 10 --pause-ms 6000
 *   pnpm eval-grading --dry-run                # only checks the essay files
 *
 * Each essay is graded by each provider with the app's own prompt, schema and
 * band rounding. Prints a table (mean absolute error, % within ±0.5 band,
 * % invalid JSON, average time) and saves eval/results/<date>.json.
 * Provider keys come from .env.local (GEMINI_API_KEY, ZAI_API_KEY, OPENROUTER_API_KEY).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defaultChain } from "../lib/grading/config.ts";
import { callChat } from "../lib/grading/providers.ts";
import { formatTable, resultFileName, summarize } from "../lib/eval/report.ts";
import { gradeAll, type EssayOutcome } from "../lib/eval/run.ts";
import { evalEssaySchema, type EvalEssay } from "../lib/eval/schema.ts";

type Args = { dir: string; out: string; providers: string[] | null; limit: number | null; pauseMs: number; dryRun: boolean };

function option(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

function parseArgs(argv: string[]): Args {
  const limit = Number(option(argv, "--limit"));
  const pause = Number(option(argv, "--pause-ms"));
  const providers = option(argv, "--providers");
  return {
    dir: option(argv, "--dir") ?? "eval/essays",
    out: option(argv, "--out") ?? "eval/results",
    providers: providers ? providers.split(",").map((p) => p.trim()).filter(Boolean) : null,
    limit: Number.isInteger(limit) && limit > 0 ? limit : null,
    pauseMs: Number.isFinite(pause) && pause >= 0 ? pause : 4000,
    dryRun: argv.includes("--dry-run"),
  };
}

function loadEssays(dir: string): { essays: EvalEssay[]; problems: string[] } {
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  const essays: EvalEssay[] = [];
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const file of files) {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
    } catch (error) {
      problems.push(`${file}: not valid JSON (${(error as Error).message})`);
      continue;
    }
    const parsed = evalEssaySchema.safeParse(json);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      problems.push(`${file}: ${issue?.path.join(".") || "root"}: ${issue?.message ?? "invalid"}`);
    } else if (ids.has(parsed.data.id)) {
      problems.push(`${file}: id "${parsed.data.id}" is used twice`);
    } else {
      ids.add(parsed.data.id);
      essays.push(parsed.data);
    }
  }
  return { essays, problems };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");

  if (!existsSync(args.dir)) {
    console.error(`No essay folder at ${args.dir}. Put essays with examiner bands there (see README, "Grading accuracy").`);
    process.exit(1);
  }
  const { essays: all, problems } = loadEssays(args.dir);
  for (const problem of problems) console.warn(`✗ ${problem}`);
  const essays = args.limit ? all.slice(0, args.limit) : all;
  console.log(`${all.length} valid essay(s), ${problems.length} file(s) with problems in ${args.dir}.`);
  if (essays.length === 0) process.exit(1);
  if (args.dryRun) process.exit(problems.length > 0 ? 1 : 0);

  const chain = defaultChain(process.env).filter((p) => !args.providers || args.providers.includes(p.id));
  if (chain.length === 0) {
    console.error("No provider to test. Set GEMINI_API_KEY, ZAI_API_KEY or OPENROUTER_API_KEY in .env.local (or check --providers).");
    process.exit(1);
  }

  const deps = {
    call: callChat,
    now: () => performance.now(),
    sleep: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    rateLimitWaitMs: 30_000,
    pauseMs: args.pauseMs,
  };

  const results: { provider: string; model: string; outcomes: EssayOutcome[] }[] = [];
  for (const provider of chain) {
    console.log(`\nGrading ${essays.length} essay(s) with ${provider.id} (${provider.model})…`);
    const outcomes = await gradeAll(provider, essays, {
      ...deps,
      onEssay: (o, i) => {
        const result = o.band === null ? `failed (${o.failure})` : `band ${o.band}, examiner ${o.examinerBand}`;
        console.log(`  ${i + 1}/${essays.length} ${o.id}: ${result}, ${(o.ms / 1000).toFixed(1)} s`);
      },
    });
    results.push({ provider: provider.id, model: provider.model, outcomes });
  }

  const summaries = results.map((r) => summarize(r.provider, r.model, r.outcomes));
  console.log(`\n${formatTable(summaries)}\n`);

  mkdirSync(args.out, { recursive: true });
  const date = new Date().toISOString().slice(0, 10);
  const file = path.join(args.out, resultFileName(date, (name) => existsSync(path.join(args.out, name))));
  // Only ids, bands and timings: no essay text, so the results can be shared.
  const report = {
    date: new Date().toISOString(),
    essayDir: args.dir,
    essays: essays.length,
    providers: results.map((r, i) => ({ ...summaries[i], outcomes: r.outcomes })),
  };
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Saved ${file}`);
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
