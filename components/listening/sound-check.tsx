"use client";

import { CheckCircle2Icon, HeadphonesIcon, PlayIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { VolumeControl } from "@/components/listening/volume-control";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";
import { saveVolume } from "@/lib/listening/player";

type Props = {
  t: Dictionary["listening"];
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
};

/** A short C-E-G chime, made in the browser so there's no file to download. */
const NOTES = [523.25, 659.25, 783.99];
const NOTE_SECONDS = 0.4;

/** Plays a test sound at the chosen volume before a Listening test starts. */
export function SoundCheck({ t, confirmed, onConfirmedChange }: Props) {
  const [volume, setVolume] = useState(0.8);
  const [playing, setPlaying] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const context = useRef<AudioContext | null>(null);

  // Starts at the default level (the page is rendered on the server); the
  // level chosen here is saved and used by the test screen.
  useEffect(() => {
    return () => {
      void context.current?.close();
    };
  }, []);

  const changeVolume = (value: number) => {
    setVolume(value);
    saveVolume(value);
  };

  const play = async () => {
    if (typeof window.AudioContext !== "function") {
      setUnsupported(true);
      return;
    }
    context.current ??= new AudioContext();
    const ctx = context.current;
    await ctx.resume();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const start = ctx.currentTime + 0.05;
    NOTES.forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const at = start + i * NOTE_SECONDS;
      osc.type = "sine";
      osc.frequency.value = frequency;
      // Soft attack and release so the chime doesn't click.
      noteGain.gain.setValueAtTime(0, at);
      noteGain.gain.linearRampToValueAtTime(0.35 * volume, at + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, at + NOTE_SECONDS);
      osc.connect(noteGain).connect(gain);
      osc.start(at);
      osc.stop(at + NOTE_SECONDS);
    });
    setPlaying(true);
    window.setTimeout(() => setPlaying(false), NOTES.length * NOTE_SECONDS * 1000 + 100);
  };

  return (
    <section aria-labelledby="sound-check-heading" className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4">
      <div className="flex items-center gap-2">
        <HeadphonesIcon aria-hidden className="size-5 text-primary" />
        <h2 id="sound-check-heading" className="text-lg font-semibold">
          {t.soundCheck}
        </h2>
      </div>
      <p className="text-sm text-muted-foreground">{t.soundCheckHint}</p>
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[auto_1fr]">
        <Button type="button" variant="outline" onClick={() => void play()} disabled={playing}>
          <PlayIcon aria-hidden />
          {playing ? t.playingSound : t.playSound}
        </Button>
        <VolumeControl label={t.volume} value={volume} onChange={changeVolume} />
      </div>
      {unsupported && (
        <p role="alert" className="text-sm text-destructive">
          {t.soundUnsupported}
        </p>
      )}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 has-checked:border-primary">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => onConfirmedChange(e.target.checked)}
          className="size-4 accent-primary"
        />
        <span className="font-medium">{t.canHear}</span>
        {confirmed && <CheckCircle2Icon aria-hidden className="ml-auto size-5 text-green-700 dark:text-green-400" />}
      </label>
    </section>
  );
}
