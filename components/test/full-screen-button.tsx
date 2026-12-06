"use client";

import { useSyncExternalStore } from "react";
import { MaximizeIcon, MinimizeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/**
 * Hides the browser's bars during a test, like the computer-delivered exam.
 * Not shown where the browser can't go full screen (e.g. Safari on iPhone).
 */
export function FullScreenButton({ t }: { t: Dictionary["test"] }) {
  const supported = useSyncExternalStore(subscribe, () => document.fullscreenEnabled, () => false);
  const active = useSyncExternalStore(subscribe, () => document.fullscreenElement !== null, () => false);
  if (!supported) return null;

  const toggle = () => {
    // A refused request (e.g. by browser policy) just leaves the page as it is.
    const request = active ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    request.catch(() => undefined);
  };

  return (
    <Button
      type="button"
      size="icon"
      variant="outline"
      onClick={toggle}
      aria-pressed={active}
      aria-label={active ? t.exitFullScreen : t.fullScreen}
      title={active ? t.exitFullScreen : t.fullScreen}
    >
      {active ? <MinimizeIcon aria-hidden /> : <MaximizeIcon aria-hidden />}
    </Button>
  );
}
