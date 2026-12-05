/**
 * Grading providers and limits. Provider order and models live here and
 * nowhere else; keys come from the environment.
 */

export type ProviderId = "gemini" | "zai" | "openrouter" | "mock";

export type ProviderConfig = {
  id: ProviderId;
  /** OpenAI-compatible base URL; "/chat/completions" is appended. */
  baseUrl: string;
  model: string;
  apiKey: string;
  /** Can read images (needed for Academic Task 1 charts). */
  vision: boolean;
  /** Supports response_format: { type: "json_object" }. */
  jsonMode: boolean;
  timeoutMs: number;
  /** True when the key is the user's own (from Settings). */
  ownKey?: boolean;
};

type Env = Record<string, string | undefined>;

const DEFAULTS = {
  gemini: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
    vision: true,
    jsonMode: true,
  },
  zai: { baseUrl: "https://api.z.ai/api/paas/v4", model: "glm-4.7-flash", vision: false, jsonMode: true },
  openrouter: {
    baseUrl: "https://openrouter.ai/api/v1",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    vision: false,
    jsonMode: false,
  },
} as const;

const TIMEOUT_MS = 90_000;

export function providerFor(id: Exclude<ProviderId, "mock">, apiKey: string, env: Env = process.env): ProviderConfig {
  const defaults = DEFAULTS[id];
  const prefix = id.toUpperCase();
  return {
    id,
    baseUrl: env[`${prefix}_BASE_URL`] || defaults.baseUrl,
    model: env[`${prefix}_MODEL`] || defaults.model,
    apiKey,
    vision: defaults.vision,
    jsonMode: defaults.jsonMode,
    timeoutMs: TIMEOUT_MS,
  };
}

/** The shared fallback chain: Gemini -> Z.ai GLM-4.7-Flash -> OpenRouter :free. Providers without a key are skipped. */
export function defaultChain(env: Env = process.env): ProviderConfig[] {
  const chain: ProviderConfig[] = [];
  if (env.GEMINI_API_KEY) chain.push(providerFor("gemini", env.GEMINI_API_KEY, env));
  if (env.ZAI_API_KEY) chain.push(providerFor("zai", env.ZAI_API_KEY, env));
  if (env.OPENROUTER_API_KEY) chain.push(providerFor("openrouter", env.OPENROUTER_API_KEY, env));
  return chain;
}

export type OwnKey = { provider: "gemini" | "openrouter"; apiKey: string };

/** A user's own key goes first; the shared chain stays behind it as a fallback. */
export function chainFor(ownKey: OwnKey | null, env: Env = process.env): ProviderConfig[] {
  const shared = defaultChain(env);
  if (!ownKey) return shared;
  return [{ ...providerFor(ownKey.provider, ownKey.apiKey, env), ownKey: true }, ...shared];
}

/** Essays one user may send for grading per day (UTC), to protect the shared free quota. */
export function dailyEssayLimit(env: Env = process.env): number {
  const value = Number(env.GRADING_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 10;
}

/** Automatic retries of a failed job by the sweep before it waits for the user's "Retry grading". */
export const MAX_AUTO_TRIES = 3;

/** A running job older than this is treated as stuck and picked up again. */
export const STUCK_AFTER_MS = 5 * 60 * 1000;

/** Essays shorter than this are not sent to a model: there is nothing to grade. */
export const MIN_GRADABLE_WORDS = 20;

/** The offline provider used in e2e tests (mock auth). It never calls the network. */
export function mockChain(): ProviderConfig[] {
  return [{ id: "mock", baseUrl: "mock://", model: "mock-grader", apiKey: "", vision: true, jsonMode: true, timeoutMs: 1000 }];
}
