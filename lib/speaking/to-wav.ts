import { RECORDING_SAMPLE_RATE, encodeWav } from "./wav";

/**
 * Browser only: turns a MediaRecorder blob (WebM/Opus, MP4/AAC or Ogg) into a
 * 16 kHz mono WAV, which plays everywhere and which audio models accept.
 */
export async function blobToWav(blob: Blob): Promise<{ wav: Uint8Array; durationSec: number }> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const length = Math.max(1, Math.ceil(decoded.duration * RECORDING_SAMPLE_RATE));
    const offline = new OfflineAudioContext(1, length, RECORDING_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return { wav: encodeWav(rendered.getChannelData(0), RECORDING_SAMPLE_RATE), durationSec: rendered.duration };
  } finally {
    void context.close();
  }
}
