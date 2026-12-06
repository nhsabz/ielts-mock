import { z } from "zod";

/**
 * The tutor reply stream: one JSON event per line. Text arrives as "text"
 * events; the last event says how the reply ended.
 */
export const tutorEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("cut_off") }),
  z.object({ type: z.literal("failed") }),
]);

export type TutorEvent = z.infer<typeof tutorEventSchema>;

export function encodeEvent(event: TutorEvent): string {
  return `${JSON.stringify(event)}\n`;
}

/** Splits a growing buffer into complete events; returns the unfinished rest. Bad lines are skipped. */
export function parseEvents(buffer: string): { events: TutorEvent[]; rest: string } {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  const events: TutorEvent[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const parsed = tutorEventSchema.safeParse(JSON.parse(line));
      if (parsed.success) events.push(parsed.data);
    } catch {
      // A broken line is dropped; the reply's end event still arrives.
    }
  }
  return { events, rest };
}

/** Errors the tutor API answers with before any streaming starts. */
export const TUTOR_ERRORS = ["invalid", "not_found", "limit", "unavailable", "signed_out"] as const;
export type TutorError = (typeof TUTOR_ERRORS)[number];
