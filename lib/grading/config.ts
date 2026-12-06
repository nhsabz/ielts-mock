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
  /** Can listen to audio (input_audio parts), needed to grade Speaking pronunciation. */
  audio?: boolean;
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
    model: "gemini-3.5-flash",
    vision: true,
    audio: true,
    jsonMode: true,
  },
  zai: { baseUrl: "https://api.z.ai/api/paas/v4", model: "glm-4.7-flash", vision: false, audio: false, jsonMode: true },
  openrouter: {
    baseUrl: "https://openrouter.ai/api/v1",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    vision: false,
    audio: false,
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
    audio: defaults.audio,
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

/** Speaking tests one user may send for grading per day (UTC). Audio grading is heavier than essays. */
export function dailySpeakingLimit(env: Env = process.env): number {
  const value = Number(env.SPEAKING_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 5;
}

/** Study plans one user may ask for per day (UTC). Each one is a long AI request. */
export function dailyPlanLimit(env: Env = process.env): number {
  const value = Number(env.STUDY_PLAN_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 3;
}

/** New words one user may save per day (UTC). Each new word may need an AI request; cached words are free. */
export function dailyWordLimit(env: Env = process.env): number {
  const value = Number(env.WORD_MEANING_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 40;
}

/** Tutor chat messages one user may send per day (UTC). Users with their own API key are not limited. */
export function dailyTutorLimit(env: Env = process.env): number {
  const value = Number(env.TUTOR_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 50;
}

/** How long the tutor waits for a provider to start answering before trying the next one. */
export const TUTOR_TIMEOUT_MS = 20_000;

/** A Speaking test with less recorded speech than this is not sent for grading. */
export const MIN_SPEECH_SECONDS = 20;

/** Speech-to-text, used when no audio-capable model can grade Speaking. */
export type SttConfig = { baseUrl: string; model: string; apiKey: string; timeoutMs: number };

/**
 * The free speech-to-text provider (OpenAI-compatible /audio/transcriptions).
 * Defaults to Groq's Whisper; null when no key is set.
 */
export function sttConfig(env: Env = process.env): SttConfig | null {
  if (!env.STT_API_KEY) return null;
  return {
    baseUrl: env.STT_BASE_URL || "https://api.groq.com/openai/v1",
    model: env.STT_MODEL || "whisper-large-v3-turbo",
    apiKey: env.STT_API_KEY,
    timeoutMs: TIMEOUT_MS,
  };
}

/** Automatic retries of a failed job by the sweep before it waits for the user's "Retry grading". */
export const MAX_AUTO_TRIES = 3;

/** A running job older than this is treated as stuck and picked up again. */
export const STUCK_AFTER_MS = 5 * 60 * 1000;

/** Essays shorter than this are not sent to a model: there is nothing to grade. */
export const MIN_GRADABLE_WORDS = 20;

/** The offline provider used in e2e tests (mock auth). It never calls the network. */
export function mockChain(): ProviderConfig[] {
  return [
    { id: "mock", baseUrl: "mock://", model: "mock-grader", apiKey: "", vision: true, audio: true, jsonMode: true, timeoutMs: 1000 },
  ];
}
