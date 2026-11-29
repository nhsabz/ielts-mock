import { describe, expect, it } from "vitest";
import { bn } from "@/lib/i18n/bn";
import { en } from "@/lib/i18n/en";
import { format, getDictionary } from "@/lib/i18n";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("i18n", () => {
  it("has a Bangla string for every English string", () => {
    expect(keyPaths(bn).sort()).toEqual(keyPaths(en).sort());
  });

  it("returns the dictionary for a language", () => {
    expect(getDictionary("bn").dashboard.signOut).toBe(bn.dashboard.signOut);
    expect(getDictionary().landing.headline).toBe(en.landing.headline);
  });

  it("fills placeholders and leaves unknown ones alone", () => {
    expect(format("Hello, {name}", { name: "Rina" })).toBe("Hello, Rina");
    expect(format("{days} days, {unknown}", { days: 12 })).toBe("12 days, {unknown}");
  });
});
