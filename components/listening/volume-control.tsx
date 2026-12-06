"use client";

import { Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { useId } from "react";

type Props = {
  label: string;
  value: number;
  onChange: (value: number) => void;
};

/** A labelled 0-100% volume slider (native range input, so keyboard arrows work). */
export function VolumeControl({ label, value, onChange }: Props) {
  const id = useId();
  const Icon = value === 0 ? VolumeXIcon : value < 0.5 ? Volume1Icon : Volume2Icon;
  return (
    <div className="flex min-h-11 items-center gap-2">
      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        aria-valuetext={`${Math.round(value * 100)}%`}
        className="h-2 w-full min-w-20 cursor-pointer accent-primary"
      />
    </div>
  );
}
