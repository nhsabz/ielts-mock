"use client";

import { useActionState, useTransition, useState } from "react";
import { removeOwnKeyAction, saveOwnKeyAction, type OwnKeyState } from "@/app/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Dictionary } from "@/lib/i18n";

type Props = { ts: Dictionary["settings"]; hasKey: boolean };

export function OwnKeyForm({ ts, hasKey }: Props) {
  const [state, action, pending] = useActionState<OwnKeyState, FormData>(saveOwnKeyAction, {});
  const [removeState, setRemoveState] = useState<OwnKeyState>({});
  const [removing, startRemove] = useTransition();
  const latest = removeState.status || removeState.error ? removeState : state;
  const error = latest.error ? ts.errors[latest.error] : null;
  const message = latest.status === "saved" ? ts.saved : latest.status === "removed" ? ts.removed : null;

  return (
    <div className="flex flex-col gap-4">
      <form
        action={(formData) => {
          setRemoveState({});
          action(formData);
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="key-provider">{ts.provider}</Label>
          <NativeSelect id="key-provider" name="provider" defaultValue="gemini">
            <NativeSelectOption value="gemini">{ts.gemini}</NativeSelectOption>
            <NativeSelectOption value="openrouter">{ts.openrouter}</NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="api-key">{ts.keyLabel}</Label>
          <Input
            id="api-key"
            name="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            aria-describedby="api-key-hint"
            aria-invalid={Boolean(state.error)}
          />
          <p id="api-key-hint" className="text-sm text-muted-foreground">
            {ts.keyHint}
          </p>
        </div>
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? ts.saving : ts.save}
        </Button>
      </form>

      {hasKey && (
        <Button
          type="button"
          variant="outline"
          disabled={removing}
          className="self-start"
          onClick={() => startRemove(async () => setRemoveState(await removeOwnKeyAction()))}
        >
          {ts.remove}
        </Button>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
    </div>
  );
}
