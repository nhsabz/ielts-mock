import type { Language } from "@/lib/profile/schema";
import { bn } from "./bn";
import { en, type Dictionary } from "./en";

export type { Dictionary };

const dictionaries: Record<Language, Dictionary> = { en, bn };

export function getDictionary(language: Language = "en"): Dictionary {
  return dictionaries[language];
}

/** Replaces `{key}` placeholders, e.g. format("Hello, {name}", { name: "Rina" }). */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
