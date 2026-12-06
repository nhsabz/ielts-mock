/**
 * Minimal 16-bit PCM mono WAV encoding and reading. Recordings are stored as
 * WAV because every browser can play it and audio models accept it.
 */

/** Recordings are resampled to this rate in the browser: clear speech, small files. */
export const RECORDING_SAMPLE_RATE = 16_000;

const HEADER_BYTES = 44;

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

function wavFromPcm(pcm: Int16Array, sampleRate: number): Uint8Array {
  const dataBytes = pcm.length * 2;
  const buffer = new ArrayBuffer(HEADER_BYTES + dataBytes);
  const view = new DataView(buffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < pcm.length; i++) view.setInt16(HEADER_BYTES + i * 2, pcm[i] ?? 0, true);
  return new Uint8Array(buffer);
}

/** Float samples (-1..1) to a mono 16-bit WAV file. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return wavFromPcm(pcm, sampleRate);
}

export type ParsedWav = { sampleRate: number; samples: Int16Array };

/** Reads a mono 16-bit PCM WAV (the format this app writes). Null for anything else. */
export function parseWav(bytes: Uint8Array): ParsedWav | null {
  if (bytes.length < HEADER_BYTES) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  if (ascii(0) !== "RIFF" || ascii(8) !== "WAVE") return null;

  let offset = 12;
  let sampleRate = 0;
  let format: { audioFormat: number; channels: number; bits: number } | null = null;
  while (offset + 8 <= bytes.length) {
    const id = ascii(offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      format = { audioFormat: view.getUint16(body, true), channels: view.getUint16(body + 2, true), bits: view.getUint16(body + 14, true) };
      sampleRate = view.getUint32(body + 4, true);
    } else if (id === "data") {
      if (!format || format.audioFormat !== 1 || format.channels !== 1 || format.bits !== 16 || sampleRate <= 0) return null;
      const end = Math.min(bytes.length, body + size);
      const samples = new Int16Array(Math.floor((end - body) / 2));
      for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(body + i * 2, true);
      return { sampleRate, samples };
    }
    offset = body + size + (size % 2);
  }
  return null;
}

/** Length of a WAV recording in seconds, or 0 if it can't be read. */
export function wavDurationSec(bytes: Uint8Array): number {
  const wav = parseWav(bytes);
  return wav ? wav.samples.length / wav.sampleRate : 0;
}

/**
 * Halves the sample rate (averaging each pair of samples), which halves the
 * size. Used on the server when a whole test is too big to send to a model.
 * Returns the input unchanged if it isn't a WAV this app wrote.
 */
export function halveSampleRate(bytes: Uint8Array): Uint8Array {
  const wav = parseWav(bytes);
  if (!wav || wav.sampleRate < 4000) return bytes;
  const out = new Int16Array(Math.floor(wav.samples.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.round(((wav.samples[2 * i] ?? 0) + (wav.samples[2 * i + 1] ?? 0)) / 2);
  }
  return wavFromPcm(out, Math.floor(wav.sampleRate / 2));
}
