"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatClock } from "@/lib/dates/format-duration";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { TYPING_PASSAGES, typingText } from "@/lib/typing/passages";
import { charStates, speedLevel, typingStats, writingTypingMinutes } from "@/lib/typing/score";

const DURATIONS = [1, 2, 3] as const;
/** A few letters in the first second would show a silly speed, so the live WPM waits this long. */
const LIVE_WPM_AFTER_MS = 5_000;

type Props = { t: Dictionary["typing"] };

export function TypingTest({ t }: Props) {
  const [minutes, setMinutes] = useState<(typeof DURATIONS)[number]>(1);
  const [start, setStart] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const textBox = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();

  const target = useMemo(() => typingText(start), [start]);
  const limitMs = minutes * 60_000;
  const elapsed = startedAt === null ? 0 : Math.min((endedAt ?? now) - startedAt, limitMs);
  const finished = endedAt !== null;
  const stats = typingStats(target, typed, elapsed);
  const states = useMemo(() => charStates(target, typed), [target, typed]);

  useEffect(() => {
    if (startedAt === null || finished) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time - startedAt >= limitMs) setEndedAt(startedAt + limitMs);
    }, 200);
    return () => window.clearInterval(timer);
  }, [startedAt, finished, limitMs]);

  // Keep the next character in view inside the text box.
  useEffect(() => {
    const box = textBox.current;
    const next = box?.querySelector<HTMLElement>(`[data-index="${typed.length}"]`);
    if (box && next) box.scrollTop = Math.max(0, next.offsetTop - box.offsetTop - 48);
  }, [typed.length]);

  const reset = (nextStart = start) => {
    setStart(nextStart);
    setTyped("");
    setStartedAt(null);
    setEndedAt(null);
    setNow(0);
    input.current?.focus();
  };

  const onType = (value: string) => {
    if (finished) return;
    const time = Date.now();
    if (startedAt === null) {
      setStartedAt(time);
      setNow(time);
    } else {
      setNow(time);
    }
    const next = value.slice(0, target.length);
    setTyped(next);
    if (next.length === target.length) setEndedAt(time);
  };

  const remaining = Math.max(0, limitMs - elapsed);
  const typingMinutes = writingTypingMinutes(stats.wpm);

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-wrap items-center gap-2" disabled={startedAt !== null && !finished}>
        <legend className="mb-2 text-sm font-medium">{t.duration}</legend>
        {DURATIONS.map((n) => (
          <Button
            key={n}
            type="button"
            size="sm"
            variant={minutes === n ? "default" : "outline"}
            aria-pressed={minutes === n}
            onClick={() => {
              setMinutes(n);
              reset();
            }}
          >
            {format(t.minutes, { n })}
          </Button>
        ))}
      </fieldset>

      <dl className="grid grid-cols-3 gap-2 text-center" aria-live="off">
        <Stat label={t.timeLeft} value={formatClock(Math.ceil(remaining / 1000))} testId="typing-time" />
        <Stat
          label={t.wpm}
          value={finished || elapsed >= LIVE_WPM_AFTER_MS ? String(stats.wpm) : "–"}
          testId="typing-wpm"
        />
        <Stat label={t.accuracy} value={stats.accuracy === null ? "–" : `${stats.accuracy}%`} testId="typing-accuracy" />
      </dl>

      <section aria-label={t.passageLabel}>
        <div
          ref={textBox}
          className="relative max-h-48 overflow-y-auto rounded-xl border bg-muted/30 p-4 font-mono text-base leading-8 sm:text-lg"
          data-testid="typing-text"
        >
          {states.map((state, i) => (
            <span
              key={i}
              data-index={i}
              className={cn(
                state === "pending" && "text-muted-foreground",
                state === "correct" && "text-foreground",
                state === "wrong" && "rounded-sm bg-red-100 text-red-800 underline decoration-red-600 dark:bg-red-950 dark:text-red-200",
                i === typed.length && !finished && "border-l-2 border-primary",
              )}
            >
              {target[i]}
            </span>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="typing-input">{t.inputLabel}</Label>
        <textarea
          ref={input}
          id="typing-input"
          value={typed}
          onChange={(e) => onType(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          readOnly={finished}
          rows={3}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby={hintId}
          className="w-full rounded-md border bg-background px-3 py-2 font-mono text-base shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        />
        <p id={hintId} className="text-xs text-muted-foreground">
          {t.inputHint}
        </p>
      </div>

      {finished && (
        <section
          aria-labelledby="typing-result"
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4"
          data-testid="typing-result"
        >
          <h2 id="typing-result" className="font-semibold">
            {t.resultTitle}
          </h2>
          <p className="text-3xl font-bold tabular-nums">
            {stats.wpm} <span className="text-base font-medium text-muted-foreground">WPM</span>
          </p>
          <p className="text-sm">
            {t.accuracy}: {stats.accuracy === null ? "–" : `${stats.accuracy}%`} · {t.errors}: {stats.errors}
          </p>
          {typingMinutes !== null && <p className="text-sm">{format(t.writingTime, { wpm: stats.wpm, m: typingMinutes })}</p>}
          <p className="text-sm font-medium">{t.levels[speedLevel(stats.wpm)]}</p>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => reset()}>
          {t.restart}
        </Button>
        <Button type="button" variant="outline" onClick={() => reset((start + 1) % TYPING_PASSAGES.length)}>
          {t.newText}
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border p-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
