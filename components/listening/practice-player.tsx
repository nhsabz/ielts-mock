"use client";

import { PauseIcon, PlayIcon, RotateCcwIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { VolumeControl } from "@/components/listening/volume-control";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatClock } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { PLAYBACK_SPEEDS, SKIP_SECONDS, clampTime } from "@/lib/listening/player";

type Props = {
  t: Dictionary["listening"];
  src: string;
  partLabel: string;
  volume: number;
  onVolumeChange: (value: number) => void;
};

/** Practice mode: play/pause, seek, skip ±10 s, speed and volume. */
export function PracticePlayer({ t, src, partLabel, volume, onVolumeChange }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const ids = useId();

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => setFailed(true));
    } else {
      el.pause();
    }
  };

  const seek = (seconds: number) => {
    const el = audio.current;
    if (!el) return;
    el.currentTime = clampTime(seconds, el.duration);
    setCurrent(el.currentTime);
  };

  return (
    <div className="flex flex-col gap-2" data-testid="practice-player">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          e.currentTarget.volume = volume;
          e.currentTarget.playbackRate = speed;
        }}
        onError={() => setFailed(true)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon" className="size-10" onClick={() => seek(current - SKIP_SECONDS)} aria-label={t.back10}>
          <RotateCcwIcon aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon-lg"
          onClick={toggle}
          aria-label={format(playing ? t.pausePart : t.playPart, { part: partLabel })}
          className="size-12 rounded-full"
        >
          {playing ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
        </Button>
        <Button type="button" variant="outline" size="icon" className="size-10" onClick={() => seek(current + SKIP_SECONDS)} aria-label={t.forward10}>
          <RotateCwIcon aria-hidden />
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="text-xs tabular-nums text-muted-foreground" aria-hidden>
            {formatClock(current)}
          </span>
          <label htmlFor={`${ids}-seek`} className="sr-only">
            {t.position}
          </label>
          <input
            id={`${ids}-seek`}
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration || 0))}
            step={1}
            value={Math.floor(current)}
            onChange={(e) => seek(Number(e.target.value))}
            aria-valuetext={`${formatClock(current)} / ${formatClock(duration || 0)}`}
            className="h-2 w-full min-w-16 cursor-pointer accent-primary"
          />
          <span className="text-xs tabular-nums text-muted-foreground" aria-hidden>
            {formatClock(duration || 0)}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-2">
          <label htmlFor={`${ids}-speed`} className="text-sm text-muted-foreground">
            {t.speed}
          </label>
          <NativeSelect id={`${ids}-speed`} value={String(speed)} onChange={(e) => setSpeed(Number(e.target.value))}>
            {PLAYBACK_SPEEDS.map((s) => (
              <NativeSelectOption key={s} value={String(s)}>
                {s}×
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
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
