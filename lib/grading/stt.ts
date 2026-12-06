import type { SttConfig } from "./config";
import { ProviderError, type FetchLike } from "./providers";

/**
 * Transcribes one WAV recording with an OpenAI-compatible
 * /audio/transcriptions endpoint (e.g. Groq Whisper). Throws ProviderError.
 */
export async function transcribeWav(config: SttConfig, wav: Uint8Array, fetchImpl: FetchLike = fetch): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([wav.slice()], { type: "audio/wav" }), "answer.wav");
  form.append("model", config.model);
  form.append("response_format", "json");
  form.append("language", "en");

  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl.replace(/\/$/, "")}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    const name = (error as Error).name;
    if (name === "TimeoutError" || name === "AbortError") throw new ProviderError("speech-to-text timed out", "timeout");
    throw new ProviderError("speech-to-text could not be reached", "network");
  }
  if (!response.ok) {
    // Only the status and the start of the body: never the request, which holds the key.
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    const kind = response.status === 429 ? "rate_limit" : response.status >= 500 ? "server" : "client";
    throw new ProviderError(`speech-to-text answered HTTP ${response.status}: ${detail}`, kind, response.status);
  }
  const body: unknown = await response.json().catch(() => null);
  const text = (body as { text?: unknown } | null)?.text;
  if (typeof text !== "string") throw new ProviderError("speech-to-text sent no text", "invalid_output");
  return text.trim();
}
