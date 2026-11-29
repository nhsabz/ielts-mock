"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { todayIsoDate } from "@/lib/dates/exam-countdown";
import { saveProfile } from "@/lib/db/profiles";
import {
  buildProfileSchema,
  toProfileErrorCode,
  type ProfileErrorCode,
} from "@/lib/profile/schema";

const ONBOARDING_FIELDS = ["targetBand", "examDate", "testType", "language"] as const;
export type OnboardingField = (typeof ONBOARDING_FIELDS)[number];

function isOnboardingField(field: string): field is OnboardingField {
  return (ONBOARDING_FIELDS as readonly string[]).includes(field);
}

export type OnboardingState = {
  fieldErrors: Partial<Record<OnboardingField, ProfileErrorCode>>;
  saveFailed: boolean;
};

export async function saveOnboarding(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const parsed = buildProfileSchema(todayIsoDate()).safeParse({
    targetBand: formData.get("targetBand"),
    examDate: formData.get("examDate") ?? undefined,
    testType: formData.get("testType"),
    language: formData.get("language"),
  });

  if (!parsed.success) {
    const fieldErrors: OnboardingState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0]);
      if (isOnboardingField(field)) {
        fieldErrors[field] ??= toProfileErrorCode(issue.message, field);
      }
    }
    return { fieldErrors, saveFailed: false };
  }

  const saved = await saveProfile(user, parsed.data);
  if (!saved) {
    return { fieldErrors: {}, saveFailed: true };
  }
  redirect("/dashboard");
}
