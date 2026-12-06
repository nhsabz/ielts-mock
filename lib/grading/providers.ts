import type { ProviderConfig } from "./config";
import { mockGradingReply } from "./mock-provider";

/**
 * One client for every provider, using the OpenAI-compatible chat API
 * (Gemini, Z.ai and OpenRouter all offer it).
 */

export type ChatPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  /** Base64 audio; only sent to providers with `audio: true`. */
  | { type: "input_audio"; input_audio: { data: string; format: "wav" } };
export type ChatMessage = { role: "system" | "user"; content: string | ChatPart[] };

export type FailureKind = "rate_limit" | "server" | "timeout" | "network" | "client" | "invalid_output";

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

function hasImage(messages: ChatMessage[]): boolean {
  return messages.some((m) => Array.isArray(m.content) && m.content.some((p) => p.type === "image_url"));
}

/** Sends one chat request and returns the reply text. Throws ProviderError. */
export async function callChat(
  provider: ProviderConfig,
  messages: ChatMessage[],
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  if (provider.id === "mock") return mockGradingReply(messages);

  let response: Response;
  try {
    response = await fetchImpl(`${provider.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.apiKey}` },
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: 0.2,
        ...(provider.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(provider.timeoutMs),
    });
  } catch (error) {
    const name = (error as Error).name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ProviderError(`${provider.id} timed out after ${provider.timeoutMs} ms`, "timeout");
    }
    throw new ProviderError(`${provider.id} could not be reached`, "network");
  }

  if (!response.ok) {
    // Only the status and the start of the body: never the request, which holds the key.
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    const kind: FailureKind = response.status === 429 ? "rate_limit" : response.status >= 500 ? "server" : "client";
    throw new ProviderError(`${provider.id} answered HTTP ${response.status}: ${detail}`, kind, response.status);
  }

  const body: unknown = await response.json().catch(() => null);
  const content = (body as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim() === "") {
    throw new ProviderError(`${provider.id} sent an empty reply`, "invalid_output");
  }
  return content;
}

export type Attempt = { provider: string; model: string; error: string; kind: FailureKind };

export type FallbackResult<T> =
  | { ok: true; value: T; provider: string; model: string; ownKey: boolean; attempts: Attempt[] }
  | { ok: false; attempts: Attempt[] };

type FallbackOptions<T> = {
  chain: ProviderConfig[];
  messages: ChatMessage[];
  /** Parses and validates the reply text. */
  parse: (text: string) => { ok: true; value: T } | { ok: false; error: string };
  /** Used when the first messages contain an image and a provider can't read images. */
  textOnlyMessages?: ChatMessage[];
  fetchImpl?: FetchLike;
  log?: (line: string) => void;
};

/**
 * Tries each provider in order. A provider that answers with invalid JSON gets
 * one retry. On 429, 5xx, a timeout or any other failure, the next provider is
 * tried. Returns every failed attempt so the job can record why.
 */
export async function runWithFallback<T>(options: FallbackOptions<T>): Promise<FallbackResult<T>> {
  const { chain, parse, fetchImpl = fetch, log = () => {} } = options;
  const attempts: Attempt[] = [];
  const withImage = hasImage(options.messages);

  for (const provider of chain) {
    const messages = withImage && !provider.vision ? options.textOnlyMessages : options.messages;
    if (!messages) {
      attempts.push({ provider: provider.id, model: provider.model, error: "cannot read images", kind: "client" });
      continue;
    }
    for (let tryNo = 1; tryNo <= 2; tryNo++) {
      try {
        const text = await callChat(provider, messages, fetchImpl);
        const parsed = parse(text);
        if (parsed.ok) {
          log(`grading: ${provider.id} (${provider.model}) succeeded`);
          return {
            ok: true,
            value: parsed.value,
            provider: provider.id,
            model: provider.model,
            ownKey: provider.ownKey ?? false,
            attempts,
          };
        }
        attempts.push({ provider: provider.id, model: provider.model, error: parsed.error, kind: "invalid_output" });
        log(`grading: ${provider.id} returned invalid output (try ${tryNo})`);
        if (tryNo === 2) break;
      } catch (error) {
        const failure =
          error instanceof ProviderError ? error : new ProviderError((error as Error).message, "network");
        attempts.push({ provider: provider.id, model: provider.model, error: failure.message, kind: failure.kind });
        log(`grading: ${provider.id} failed (${failure.kind}), trying the next provider`);
        // Only bad output earns a retry with the same provider.
        if (failure.kind !== "invalid_output") break;
      }
    }
  }
  return { ok: false, attempts };
}
