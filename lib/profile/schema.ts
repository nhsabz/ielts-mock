import { z } from "zod";

export const TARGET_BANDS = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9] as const;
export const TEST_TYPES = ["academic", "general"] as const;
export const LANGUAGES = ["en", "bn"] as const;

export type TestType = (typeof TEST_TYPES)[number];
export type Language = (typeof LANGUAGES)[number];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function shiftDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Validates onboarding / profile input. `today` is a YYYY-MM-DD date in UTC.
 * Exam dates one day before `today` are still accepted because the user's
 * local date can be a day behind UTC.
 */
export function buildProfileSchema(today: string) {
  const earliestExamDate = shiftDays(today, -1);
  const latestExamDate = shiftDays(today, 3 * 365);

  return z.object({
    targetBand: z.coerce
      .number({ error: "invalid_band" })
      .min(5, { error: "invalid_band" })
      .max(9, { error: "invalid_band" })
      .refine((band) => Number.isInteger(band * 2), { error: "invalid_band" }),
    examDate: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value ? value : undefined))
      .refine((value) => value === undefined || (ISO_DATE.test(value) && isRealDate(value)), {
        error: "invalid_date",
      })
      .refine((value) => value === undefined || value >= earliestExamDate, {
        error: "date_in_past",
      })
      .refine((value) => value === undefined || value <= latestExamDate, {
        error: "date_too_far",
      }),
    testType: z.enum(TEST_TYPES, { error: "invalid_test_type" }),
    language: z.enum(LANGUAGES, { error: "invalid_language" }),
  });
}

export type ProfileInput = z.output<ReturnType<typeof buildProfileSchema>>;

export const PROFILE_ERROR_CODES = [
  "invalid_band",
  "invalid_date",
  "date_in_past",
  "date_too_far",
  "invalid_test_type",
  "invalid_language",
] as const;

export type ProfileErrorCode = (typeof PROFILE_ERROR_CODES)[number];

export function toProfileErrorCode(message: string, field: string): ProfileErrorCode {
  if ((PROFILE_ERROR_CODES as readonly string[]).includes(message)) {
    return message as ProfileErrorCode;
  }
  const fallback: Record<string, ProfileErrorCode> = {
    targetBand: "invalid_band",
    examDate: "invalid_date",
    testType: "invalid_test_type",
    language: "invalid_language",
  };
  return fallback[field] ?? "invalid_band";
}

export type Profile = ProfileInput & {
  userId: string;
  displayName: string | null;
};
