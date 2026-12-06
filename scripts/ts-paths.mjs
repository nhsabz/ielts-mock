// Lets scripts run app code (lib/) with Node's built-in TypeScript support:
// resolves the "@/" alias to the project root and adds the missing ".ts" to
// extensionless imports, the way Next.js and Vitest do.
//
//   node --import ./scripts/ts-paths.mjs scripts/some-script.ts
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const ENDINGS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
const HAS_EXTENSION = /\.(?:[cm]?[jt]sx?|json)$/;

function findFile(base) {
  for (const ending of ENDINGS) {
    const url = new URL(base.href + ending);
    const file = fileURLToPath(url);
    if (existsSync(file) && statSync(file).isFile()) return url.href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (specifier.startsWith("@/")) {
      base = new URL(specifier.slice(2), ROOT);
    } else if (/^\.\.?\//.test(specifier) && !HAS_EXTENSION.test(specifier) && context.parentURL?.startsWith("file:")) {
      base = new URL(specifier, context.parentURL);
    }
    const found = base && findFile(base);
    return found ? { url: found, shortCircuit: true } : nextResolve(specifier, context);
  },
});
