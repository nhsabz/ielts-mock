import { describe, expect, it } from "vitest";
import { buildProfileSchema, toProfileErrorCode } from "@/lib/profile/schema";

const TODAY = "2026-11-30";
const schema = buildProfileSchema(TODAY);

const valid = {
  targetBand: "6.5",
  examDate: "2027-03-15",
  testType: "academic",
  language: "bn",
};

function firstError(input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  if (result.success) {
    return null;
  }
  const issue = result.error.issues[0];
  return { field: String(issue.path[0]), message: issue.message };
}

describe("buildProfileSchema", () => {
  it("accepts a complete profile and converts the band to a number", () => {
    expect(schema.parse(valid)).toEqual({
      targetBand: 6.5,
      examDate: "2027-03-15",
      testType: "academic",
      language: "bn",
    });
  });

  it.each(["5.0", "5.5", "7", "8.5", "9.0"])("accepts target band %s", (band) => {
    expect(schema.safeParse({ ...valid, targetBand: band }).success).toBe(true);
  });

  it.each(["4.5", "9.5", "6.25", "7.3", "", "abc"])("rejects target band %j", (band) => {
    expect(firstError({ ...valid, targetBand: band })).toEqual({
      field: "targetBand",
      message: "invalid_band",
    });
  });

  it("treats a missing or empty exam date as no date", () => {
    expect(schema.parse({ ...valid, examDate: "" }).examDate).toBeUndefined();
    expect(schema.parse({ ...valid, examDate: undefined }).examDate).toBeUndefined();
  });

  it("rejects badly formatted and impossible dates", () => {
    expect(firstError({ ...valid, examDate: "15/03/2027" })?.message).toBe("invalid_date");
    expect(firstError({ ...valid, examDate: "2027-02-30" })?.message).toBe("invalid_date");
  });

  it("allows yesterday (time zones) but not earlier", () => {
    expect(schema.safeParse({ ...valid, examDate: "2026-11-29" }).success).toBe(true);
    expect(firstError({ ...valid, examDate: "2026-11-28" })?.message).toBe("date_in_past");
  });

  it("rejects exam dates more than 3 years away", () => {
    expect(firstError({ ...valid, examDate: "2030-01-01" })?.message).toBe("date_too_far");
  });

  it("only accepts academic or general", () => {
    expect(schema.safeParse({ ...valid, testType: "general" }).success).toBe(true);
    expect(firstError({ ...valid, testType: "ukvi" })?.message).toBe("invalid_test_type");
  });

  it("only accepts English or Bangla", () => {
    expect(schema.safeParse({ ...valid, language: "en" }).success).toBe(true);
    expect(firstError({ ...valid, language: "hi" })?.message).toBe("invalid_language");
  });
});

describe("toProfileErrorCode", () => {
  it("keeps known codes and maps unknown messages to the field's code", () => {
    expect(toProfileErrorCode("date_in_past", "examDate")).toBe("date_in_past");
    expect(toProfileErrorCode("Invalid input: expected string", "examDate")).toBe("invalid_date");
    expect(toProfileErrorCode("Invalid input", "language")).toBe("invalid_language");
  });
});
