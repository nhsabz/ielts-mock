"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { retryWritingGrading } from "@/app/attempts/writing-actions";

type Props = { attemptId: string; labels: { retry: string; retrying: string; retryFailed: string } };

export function RetryGradingButton({ attemptId, labels }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await retryWritingGrading({ attemptId });
            setFailed(!result.ok);
            router.refresh();
          })
        }
      >
        {pending ? labels.retrying : labels.retry}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {labels.retryFailed}
        </p>
      )}
    </div>
  );
}
