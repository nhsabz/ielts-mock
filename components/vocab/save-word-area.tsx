"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";
import { SaveWordButton } from "./save-word-button";

/** Wraps text (e.g. a Listening transcript) so a selected word can be saved. */
export function SaveWordArea({ t, source, children }: { t: Dictionary["vocab"]; source: string; children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState("");

  useEffect(() => {
    const onChange = () => {
      const current = document.getSelection();
      const inside = current && current.rangeCount > 0 && container.current?.contains(current.anchorNode);
      // Keep the last selection while the toolbar button takes focus.
      if (inside) setSelection(current.toString());
    };
    document.addEventListener("selectionchange", onChange);
    return () => document.removeEventListener("selectionchange", onChange);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div role="toolbar" aria-label={t.saveToolbar} className="flex flex-wrap items-center gap-2">
        <SaveWordButton t={t} selection={selection} source={source} />
        <span className="text-xs text-muted-foreground">{t.selectToSave}</span>
      </div>
      <div ref={container} className="flex flex-col gap-6">
        {children}
      </div>
    </div>
  );
}
