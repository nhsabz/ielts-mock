import "server-only";
import { z } from "zod";
import { isMockAuthEnabled } from "@/lib/auth/mock-mode";
import type { AuthUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "./supabase-admin";
import { createSupabaseServerClient } from "./supabase-server";

export const SPEAKING_AUDIO_BUCKET = "speaking-audio";
// Vercel caps request bodies at 4.5 MB; 2 minutes of 16 kHz WAV is about 3.7 MB.
export const MAX_RECORDING_BYTES = 4 * 1024 * 1024;

const SIGNED_URL_SECONDS = 60 * 60 * 3;

export type SpeakingRecording = {
  id: string;
  attemptId: string;
  userId: string;
  partNo: 1 | 2 | 3;
  position: number;
  question: string;
  /** Path inside the speaking-audio bucket. */
  audioPath: string;
  durationSec: number;
};

export type NewRecording = {
  partNo: 1 | 2 | 3;
  position: number;
  question: string;
  bytes: Uint8Array;
  durationSec: number;
};

// ---- Mock store (Playwright) ----

type MockAudio = { ownerId: string; bytes: Uint8Array };
const globalStore = globalThis as typeof globalThis & {
  __mockRecordings?: Map<string, SpeakingRecording>;
  __mockSpeakingAudio?: Map<string, MockAudio>;
};
function mockRecordings(): Map<string, SpeakingRecording> {
  globalStore.__mockRecordings ??= new Map();
  return globalStore.__mockRecordings;
}
function mockAudio(): Map<string, MockAudio> {
  globalStore.__mockSpeakingAudio ??= new Map();
  return globalStore.__mockSpeakingAudio;
}

/** "<user id>/<attempt id>/p<part>-<position>.wav"; the first folder must be the user's id (storage policy). */
export function recordingPath(userId: string, attemptId: string, partNo: number, position: number): string {
  return `${userId}/${attemptId}/p${partNo}-${position}.wav`;
}

const recordingRow = z.object({
  id: z.string(),
  attempt_id: z.string(),
  user_id: z.string(),
  part_no: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  position: z.number(),
  question: z.string(),
  audio_path: z.string(),
  duration_sec: z.coerce.number(),
});
const RECORDING_COLUMNS = "id, attempt_id, user_id, part_no, position, question, audio_path, duration_sec";

function toRecording(row: z.infer<typeof recordingRow>): SpeakingRecording {
  return {
    id: row.id,
    attemptId: row.attempt_id,
    userId: row.user_id,
    partNo: row.part_no,
    position: row.position,
    question: row.question,
    audioPath: row.audio_path,
    durationSec: row.duration_sec,
  };
}

function byOrder(a: SpeakingRecording, b: SpeakingRecording): number {
  return a.partNo - b.partNo || a.position - b.position;
}

/**
 * Stores one answer (replacing an earlier take of the same question). The
 * caller has checked that the attempt is the user's own open Speaking attempt.
 */
export async function saveRecording(user: AuthUser, attemptId: string, input: NewRecording): Promise<void> {
  const audioPath = recordingPath(user.id, attemptId, input.partNo, input.position);
  const durationSec = Math.round(input.durationSec * 10) / 10;

  if (isMockAuthEnabled()) {
    mockAudio().set(audioPath, { ownerId: user.id, bytes: input.bytes });
    const existing = [...mockRecordings().values()].find((r) => r.audioPath === audioPath);
    const id = existing?.id ?? crypto.randomUUID();
    mockRecordings().set(id, {
      id,
      attemptId,
      userId: user.id,
      partNo: input.partNo,
      position: input.position,
      question: input.question,
      audioPath,
      durationSec,
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  const upload = await supabase.storage
    .from(SPEAKING_AUDIO_BUCKET)
    .upload(audioPath, input.bytes, { contentType: "audio/wav", upsert: true });
  if (upload.error) throw new Error(`Could not upload recording: ${upload.error.message}`);

  // Users can't write recording rows; the server does, after its own checks.
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("speaking_recordings").upsert(
    {
      attempt_id: attemptId,
      user_id: user.id,
      part_no: input.partNo,
      position: input.position,
      question: input.question,
      audio_path: audioPath,
      duration_sec: durationSec,
    },
    { onConflict: "attempt_id,part_no,position" },
  );
  if (error) throw new Error(`Could not save recording: ${error.message}`);
}

/** The user's recordings for one attempt, in test order. */
export async function listOwnRecordings(user: AuthUser, attemptId: string): Promise<SpeakingRecording[]> {
  if (isMockAuthEnabled()) {
    return [...mockRecordings().values()].filter((r) => r.attemptId === attemptId && r.userId === user.id).sort(byOrder);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("speaking_recordings")
    .select(RECORDING_COLUMNS)
    .eq("attempt_id", attemptId)
    .eq("user_id", user.id);
  if (error) throw new Error(`Could not load recordings: ${error.message}`);
  return z.array(recordingRow).parse(data).map(toRecording).sort(byOrder);
}

/** Recordings of any user's attempt, for the grading worker (service role). */
export async function listRecordingsForGrading(attemptId: string): Promise<SpeakingRecording[]> {
  if (isMockAuthEnabled()) {
    return [...mockRecordings().values()].filter((r) => r.attemptId === attemptId).sort(byOrder);
  }
  const { data, error } = await createSupabaseAdminClient()
    .from("speaking_recordings")
    .select(RECORDING_COLUMNS)
    .eq("attempt_id", attemptId);
  if (error) throw new Error(`Could not load recordings: ${error.message}`);
  return z.array(recordingRow).parse(data).map(toRecording).sort(byOrder);
}

/** The WAV bytes of a recording, for the grading worker (service role). */
export async function downloadRecording(audioPath: string): Promise<Uint8Array | null> {
  if (isMockAuthEnabled()) return mockAudio().get(audioPath)?.bytes ?? null;
  const { data } = await createSupabaseAdminClient().storage.from(SPEAKING_AUDIO_BUCKET).download(audioPath);
  return data ? new Uint8Array(await data.arrayBuffer()) : null;
}

/** Short-lived playback URLs, keyed by recording id. */
export async function recordingUrls(recordings: SpeakingRecording[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (recordings.length === 0) return urls;
  if (isMockAuthEnabled()) {
    for (const r of recordings) urls.set(r.id, `/api/mock-speaking/${r.audioPath.split("/").map(encodeURIComponent).join("/")}`);
    return urls;
  }
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage
    .from(SPEAKING_AUDIO_BUCKET)
    .createSignedUrls(recordings.map((r) => r.audioPath), SIGNED_URL_SECONDS);
  const byPath = new Map((data ?? []).map((item) => [item.path, item.signedUrl]));
  for (const r of recordings) {
    const url = byPath.get(r.audioPath);
    if (url) urls.set(r.id, url);
  }
  return urls;
}

/** Mock mode only: a recording's bytes if it belongs to this user. */
export function mockRecordingAudio(user: AuthUser, audioPath: string): Uint8Array | null {
  const file = mockAudio().get(audioPath);
  return file && file.ownerId === user.id ? file.bytes : null;
}
