import { expect, type Page, type TestInfo } from "@playwright/test";

/** Signs in a fresh mock user and completes onboarding (English, Academic, band 7). */
export async function signInNewStudent(page: Page, testInfo: TestInfo, prefix: string) {
  const email = `${prefix}-${testInfo.project.name}-${Date.now()}@example.com`;
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Target band").selectOption("7.0");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** True if the page is wider than the viewport (horizontal scrolling). */
export async function hasHorizontalScroll(page: Page): Promise<boolean> {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  return width > (page.viewportSize()?.width ?? Infinity);
}
