"use client";

import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Dictionary } from "@/lib/i18n";
import { TARGET_BANDS, type Language, type TestType } from "@/lib/profile/schema";
import { saveOnboarding, type OnboardingField, type OnboardingState } from "./actions";

const initialState: OnboardingState = { fieldErrors: {}, saveFailed: false };

type Props = {
  t: Dictionary["onboarding"];
};

export function OnboardingForm({ t }: Props) {
  const [state, formAction, pending] = useActionState(saveOnboarding, initialState);
  // Controlled fields, so a failed submit doesn't clear what the user chose.
  const [targetBand, setTargetBand] = useState("6.5");
  const [examDate, setExamDate] = useState("");
  const [testType, setTestType] = useState<TestType>("academic");
  const [language, setLanguage] = useState<Language>("en");
  const ids = useId();

  const errorFor = (field: OnboardingField) => {
    const code = state.fieldErrors[field];
    return code ? t.errors[code] : null;
  };
  const errorId = (field: OnboardingField) => `${ids}-${field}-error`;
  const describe = (field: OnboardingField, extra?: string) =>
    [errorFor(field) ? errorId(field) : null, extra].filter(Boolean).join(" ") || undefined;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="targetBand">{t.targetBand}</Label>
        <NativeSelect
          id="targetBand"
          name="targetBand"
          value={targetBand}
          onChange={(event) => setTargetBand(event.target.value)}
          aria-invalid={errorFor("targetBand") ? true : undefined}
          aria-describedby={describe("targetBand")}
          className="w-full"
        >
          {TARGET_BANDS.map((band) => (
            <NativeSelectOption key={band} value={band.toFixed(1)}>
              {band.toFixed(1)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={errorId("targetBand")} message={errorFor("targetBand")} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="examDate">{t.examDate}</Label>
        <Input
          id="examDate"
          name="examDate"
          type="date"
          value={examDate}
          onChange={(event) => setExamDate(event.target.value)}
          aria-invalid={errorFor("examDate") ? true : undefined}
          aria-describedby={describe("examDate", `${ids}-examDate-hint`)}
        />
        <p id={`${ids}-examDate-hint`} className="text-sm text-muted-foreground">
          {t.examDateHint}
        </p>
        <FieldError id={errorId("examDate")} message={errorFor("examDate")} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend id={`${ids}-testType-legend`} className="mb-2 text-sm font-medium">
          {t.testType}
        </legend>
        <RadioGroup
          name="testType"
          value={testType}
          onValueChange={(value) => setTestType(value as TestType)}
          aria-labelledby={`${ids}-testType-legend`}
          aria-describedby={describe("testType")}
        >
          <RadioOption value="academic" label={t.academic} />
          <RadioOption value="general" label={t.general} />
        </RadioGroup>
        <FieldError id={errorId("testType")} message={errorFor("testType")} />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend id={`${ids}-language-legend`} className="mb-2 text-sm font-medium">
          {t.language}
        </legend>
        <RadioGroup
          name="language"
          value={language}
          onValueChange={(value) => setLanguage(value as Language)}
          aria-labelledby={`${ids}-language-legend`}
          aria-describedby={describe("language")}
        >
          <RadioOption value="en" label={t.english} />
          <RadioOption value="bn" label={t.bangla} />
        </RadioGroup>
        <FieldError id={errorId("language")} message={errorFor("language")} />
      </fieldset>

      {state.saveFailed && (
        <p role="alert" className="text-sm text-destructive">
          {t.errors.save_failed}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t.saving : t.save}
      </Button>
    </form>
  );
}

function RadioOption({ value, label }: { value: string; label: string }) {
  return (
    <Label className="min-h-10 cursor-pointer gap-3 rounded-lg border px-3 py-2 font-normal has-data-checked:border-primary">
      <RadioGroupItem value={value} />
      {label}
    </Label>
  );
}

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}
