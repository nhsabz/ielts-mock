import { expect, test } from "@playwright/test";
import { hasHorizontalScroll } from "./helpers";

test("anyone can read a lesson in English, Bangla or both", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Study lessons" }).click();
  await expect(page).toHaveURL(/\/study$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Learn the IELTS, step by step");
  await expect(page.getByRole("heading", { name: "Reading", level: 2 })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByRole("link", { name: /TRUE \/ FALSE \/ NOT GIVEN/ }).click();
  await expect(page).toHaveURL(/\/study\/reading-true-false-not-given$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("TRUE / FALSE / NOT GIVEN");

  const point = "FALSE means the passage says the opposite. NOT GIVEN means the passage doesn't say either way.";
  const pointBn = "FALSE মানে passage উল্টো কথা বলে। NOT GIVEN মানে passage এ বিষয়ে কিছুই বলে না।";
  // "Both" is the default.
  await expect(page.getByText(point)).toBeVisible();
  await expect(page.getByText(pointBn)).toBeVisible();

  await page.getByText("বাংলা", { exact: true }).click();
  await expect(page.getByText(pointBn)).toBeVisible();
  await expect(page.getByText(point)).toHaveCount(0);

  // The choice is remembered on this device.
  await page.reload();
  await expect(page.getByText(pointBn)).toBeVisible();
  await expect(page.getByText(point)).toHaveCount(0);
  await page.getByText("English", { exact: true }).click();
  await expect(page.getByText(point)).toBeVisible();
  await expect(page.getByText(pointBn)).toHaveCount(0);

  await expect(page.getByText("Sign in to open the original handouts (PDF, with Bangla notes).")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByRole("link", { name: /^Next/ }).click();
  await expect(page).toHaveURL(/\/study\/reading-matching-information$/);
  await page.getByRole("link", { name: "Practise Reading" }).click();
  await expect(page).toHaveURL(/\/(reading|login)$/);
});
