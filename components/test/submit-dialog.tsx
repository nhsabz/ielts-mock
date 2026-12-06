"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Dictionary } from "@/lib/i18n";

type Props = {
  t: Dictionary["test"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  summary: string;
  warnings: string[];
  submitting: boolean;
  onConfirm: () => void;
};

/** "Submit your answers?" confirmation. */
export function SubmitDialog({ t, open, onOpenChange, title, summary, warnings, submitting, onConfirm }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
        {warnings.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t.keepWorking}
          </Button>
          <Button type="button" onClick={onConfirm} disabled={submitting}>
            {submitting ? t.submitting : t.confirmSubmit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
