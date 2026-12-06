"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "openmock:read-aloud";

/** Reads questions aloud with the browser's own text-to-speech, like an examiner would. Remembered per device. */
export function useReadAloud() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return window.localStorage.getItem(KEY) !== "off";
    } catch {
      return true;
    }
  });
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const speak = useCallback(
    (text: string) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-GB";
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    },
    [supported],
  );

  const cancel = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  useEffect(() => cancel, [cancel]);

  const toggle = (value: boolean) => {
    setEnabled(value);
    if (!value) cancel();
    try {
      window.localStorage.setItem(KEY, value ? "on" : "off");
    } catch {
      // Not remembered in private browsing; the toggle still works.
    }
  };

  return { enabled, supported, speak, cancel, toggle };
}
