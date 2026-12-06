"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { blobToWav } from "@/lib/speaking/to-wav";

export type RecorderStatus = "idle" | "recording" | "processing";
export type RecorderError = "denied" | "unsupported" | "failed";
export type Recording = { wav: Uint8Array; durationSec: number };

/**
 * Records from the microphone with MediaRecorder and returns a WAV. Shows a
 * live input level and stops by itself at maxSeconds. The microphone stays
 * open between answers (so each one starts instantly) and is released on unmount.
 */
export function useRecorder(onFinished: (recording: Recording) => void) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [error, setError] = useState<RecorderError | null>(null);
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const meter = useRef<{ context: AudioContext; frame: number } | null>(null);
  const timer = useRef<number | null>(null);
  const finished = useRef(onFinished);

  useEffect(() => {
    finished.current = onFinished;
  });

  const stopMeter = useCallback(() => {
    if (meter.current) {
      cancelAnimationFrame(meter.current.frame);
      void meter.current.context.close();
      meter.current = null;
    }
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setLevel(0);
  }, []);

  useEffect(
    () => () => {
      stopMeter();
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
    },
    [stopMeter],
  );

  const startMeter = (source: MediaStream) => {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(source).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    const tick = () => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += v * v;
      // RMS scaled so normal speech fills most of the bar.
      setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
      if (meter.current) meter.current.frame = requestAnimationFrame(tick);
    };
    meter.current = { context, frame: requestAnimationFrame(tick) };
  };

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(
    async (maxSeconds: number) => {
      setError(null);
      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError("unsupported");
        return;
      }
      try {
        stream.current ??= await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
        });
      } catch (e) {
        setError((e as Error).name === "NotAllowedError" ? "denied" : "failed");
        return;
      }
      const source = stream.current;
      const chunks: Blob[] = [];
      const media = new MediaRecorder(source);
      recorder.current = media;
      media.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      media.onstop = async () => {
        stopMeter();
        setStatus("processing");
        try {
          const recording = await blobToWav(new Blob(chunks, { type: media.mimeType }));
          setStatus("idle");
          finished.current(recording);
        } catch {
          setStatus("idle");
          setError("failed");
        }
      };
      media.start(1000);
      startMeter(source);
      const startedAt = performance.now();
      setElapsed(0);
      timer.current = window.setInterval(() => {
        const seconds = (performance.now() - startedAt) / 1000;
        setElapsed(Math.floor(seconds));
        if (seconds >= maxSeconds) stop();
      }, 250);
      setStatus("recording");
    },
    [stop, stopMeter],
  );

  return { status, error, level, elapsed, start, stop };
}
