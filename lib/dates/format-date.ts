import type { Language } from "@/lib/profile/schema";

/** A short date in Bangladesh time, e.g. "10 Jun 2026" (or in Bangla digits for Bangla users). */
export function shortDate(value: string | number, language: Language = "en"): string {
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

/** A weekday initial for chart labels, e.g. "Mon". */
export function shortWeekday(isoDate: string, language: Language = "en"): string {
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}
