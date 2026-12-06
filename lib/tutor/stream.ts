import type { ProviderConfig } from "@/lib/grading/config";
import { ProviderError, streamChat, type Attempt, type FetchLike, type StreamMessage } from "@/lib/grading/providers";

export type StreamOutcome =
  /** The reply finished. */
  | { status: "done"; provider: string; model: string }
  /** The reply started, then the provider failed; what was sent stays. */
  | { status: "cut_off"; provider: string; model: string; error: string }
  /** No provider sent anything. */
  | { status: "failed"; attempts: Attempt[] };

type Options = {
  chain: ProviderConfig[];
  messages: StreamMessage[];
  /** Called with each piece of text as it arrives. */
  onText: (piece: string) => void;
  /** Stop reading once the reply is this long. */
  maxChars: number;
  fetchImpl?: FetchLike;
  log?: (line: string) => void;
  /** Swappable for tests. */
  stream?: typeof streamChat;
};

function failureOf(error: unknown): ProviderError {
  return error instanceof ProviderError ? error : new ProviderError((error as Error).message, "network");
}

/**
 * Streams a reply, trying each provider in order. A provider that fails before
 * sending any text (429, 5xx, timeout, bad stream) is skipped for the next one.
 * Once text has been sent to the student it can't be taken back, so a later
 * failure ends the reply as "cut_off" instead of starting again elsewhere.
 */
export async function streamWithFallback(options: Options): Promise<StreamOutcome> {
  const { chain, messages, onText, maxChars, fetchImpl = fetch, log = () => {}, stream = streamChat } = options;
  const attempts: Attempt[] = [];

  for (const provider of chain) {
    let sent = 0;
    try {
      for await (const piece of stream(provider, messages, fetchImpl)) {
        const room = maxChars - sent;
        const text = piece.slice(0, room);
        if (text) {
          onText(text);
          sent += text.length;
        }
        if (sent >= maxChars) break;
      }
      if (sent === 0) throw new ProviderError(`${provider.id} sent an empty reply`, "invalid_output");
      log(`tutor: ${provider.id} (${provider.model}) answered`);
      return { status: "done", provider: provider.id, model: provider.model };
    } catch (error) {
      const failure = failureOf(error);
      if (sent > 0) {
        log(`tutor: ${provider.id} broke off mid-reply (${failure.kind})`);
        return { status: "cut_off", provider: provider.id, model: provider.model, error: failure.message };
      }
      attempts.push({ provider: provider.id, model: provider.model, error: failure.message, kind: failure.kind });
      log(`tutor: ${provider.id} failed (${failure.kind}), trying the next provider`);
    }
  }
  return { status: "failed", attempts };
}
