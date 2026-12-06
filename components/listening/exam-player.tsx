"use client";

import { PlayIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { VolumeControl } from "@/components/listening/volume-control";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";

export type ExamAudioProgress = { part: number; position: number };

type Props = {
  t: Dictionary["listening"];
  partLabels: string[];
  sources: string[];
  /** Where the audio was when the page was last saved. */
  initial: ExamAudioProgress;
  volume: number;
  onVolumeChange: (value: number) => void;
  /** Called every few seconds and at each part change, for autosave. */
  onProgress: (progress: ExamAudioProgress) => void;
  /** Called once the last part has finished. */
  onFinished: () => void;
};

/** Save the position every 5 seconds of audio, not on every timeupdate. */
const SAVE_STEP_SECONDS = 5;

/**
 * Exam mode: the parts play once, one after another, with no pause or seek.
 * Only the volume can be changed. After a reload the audio carries on from
 * the last saved position (the browser needs one tap to start sound again).
 */
export function ExamPlayer({ t, partLabels, sources, initial, volume, onVolumeChange, onProgress, onFinished }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [part, setPart] = useState(initial.part);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(initial.position);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const resumeAt = useRef(initial.position);
  const lastSaved = useRef(initial.position);
  const autoplayNext = useRef(false);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);

  const start = () => {
    const el = audio.current;
    if (!el) return;
    setFailed(false);
    setStarted(true);
    el.play().catch(() => setFailed(true));
  };

  const finishedAll = part >= sources.length;
  const resuming = !started && (initial.part > 0 || initial.position > 0);
  const label = partLabels[Math.min(part, partLabels.length - 1)] ?? "";
  const percent = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  if (finishedAll) {
    return (
      <p className="text-sm font-medium" data-testid="exam-audio-done">
        {t.audioFinished}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2" data-testid="exam-player">
      <audio
        ref={audio}
        src={sources[part]}
        preload="auto"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          setDuration(el.duration);
          el.volume = volume;
          if (resumeAt.current > 0 && resumeAt.current < el.duration) el.currentTime = resumeAt.current;
          resumeAt.current = 0;
          if (autoplayNext.current) {
            autoplayNext.current = false;
            el.play().catch(() => setStarted(false));
          }
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          const position = e.currentTarget.currentTime;
          setCurrent(position);
          if (Math.abs(position - lastSaved.current) >= SAVE_STEP_SECONDS) {
            lastSaved.current = position;
            onProgress({ part, position: Math.floor(position) });
          }
        }}
        onEnded={() => {
          const next = part + 1;
          lastSaved.current = 0;
          setCurrent(0);
          setDuration(0);
          onProgress({ part: next, position: 0 });
          if (next >= sources.length) {
            onFinished();
          } else {
            autoplayNext.current = true;
          }
          setPart(next);
        }}
        onError={() => setFailed(true)}
      />
      <div className="flex flex-wrap items-center gap-3">
        {!playing && (
          <Button type="button" onClick={start} className="min-h-11">
            <PlayIcon aria-hidden />
            {resuming ? t.resumeAudio : started ? t.continueAudio : t.startAudio}
          </Button>
        )}
        <p className="text-sm font-medium" aria-live="polite">
          {playing ? format(t.nowPlaying, { part: label }) : format(t.readyToPlay, { part: label })}
        </p>
      </div>
      <Progress value={percent} aria-label={format(t.partProgress, { part: label })} />
      <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[auto_1fr]">
        <p className="text-xs text-muted-foreground">{t.examAudioRule}</p>
        <VolumeControl label={t.volume} value={volume} onChange={onVolumeChange} />
      </div>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t.audioFailed}
        </p>
      )}
    </div>
  );
}
