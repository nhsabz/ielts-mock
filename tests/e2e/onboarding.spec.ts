import { expect, test } from "@playwright/test";

function isoDateInDays(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test("new user signs in, completes onboarding and sees the dashboard", async ({ page }, testInfo) => {
  const email = `student-${testInfo.project.name}-${Date.now()}@example.com`;
  const localPart = email.split("@")[0];

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("heading", { name: "Set up your practice" })).toBeVisible();

  await page.getByLabel("Exam date (optional)").fill(isoDateInDays(-10));
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("The exam date can't be in the past.")).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel("Target band").selectOption("7.5");
  await page.getByLabel("Exam date (optional)").fill(isoDateInDays(30));
  await page.getByRole("radio", { name: "General Training" }).click();
  await page.getByRole("radio", { name: "Bangla (বাংলা)" }).click();
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`হ্যালো, ${localPart}`);
  await expect(page.getByText("7.5", { exact: true })).toBeVisible();
  await expect(page.getByText("General Training", { exact: true })).toBeVisible();
  await expect(page.getByText("আর 30 দিন বাকি")).toBeVisible();

  for (const skill of ["Reading", "Listening", "Writing", "Speaking"]) {
    await expect(page.getByRole("link", { name: `অনুশীলন ${skill}` })).toBeVisible();
  }

  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(page.viewportSize()?.width ?? Infinity);

  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("link", { name: "অনুশীলন Reading" }).click();
  await expect(page).toHaveURL(/\/reading$/);
  await expect(page.getByRole("heading", { level: 1, name: /Reading/ })).toBeVisible();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
