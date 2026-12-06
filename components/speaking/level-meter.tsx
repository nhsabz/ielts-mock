import { cn } from "cn";

/** The microphone input level as a bar, so students can see they're being heard. */
export function LevelMeter({ label, level, active }: { label: string; level: number; active: boolean }) {
  const percent = Math.round(level * 100);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-75", active ? "bg-primary" : "bg-muted-foreground/40")}
        style={{ width: `${Math.max(active ? 3 : 0, percent)}%` }}
      />
    </div>
  );
}
