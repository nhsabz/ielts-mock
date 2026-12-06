import { expect, test } from "@playwright/test";
import { hasHorizontalScroll } from "./helpers";

test("a visitor can open the example feedback from the landing page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Practise IELTS for free");
  await expect(page.getByTestId("feedback-preview")).toContainText("5.5");
  await expect(page.getByRole("heading", { name: "Practise all four skills" })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByText("Are the band scores official?").click();
  await expect(page.getByText("They are estimates from AI models")).toBeVisible();

  await page.getByRole("link", { name: "See example feedback" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Example: AI feedback on a Task 2 essay");
  await expect(page.getByTestId("task2-band")).toHaveText("5.5");
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByTestId("task2-annotated").getByRole("button", { name: "Starting early help children" }).click();
  await expect(page.getByTestId("task2-error-detail")).toContainText("Starting early helps children");

  await page.getByRole("link", { name: "Get started" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
