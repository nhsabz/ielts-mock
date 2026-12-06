import { expect, test } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

test("dashboard and reports show progress after a Reading test", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "progress");

  // Before any test: no estimate and no results.
  await expect(page.getByTestId("overall-estimate")).toHaveText("–");
  await expect(page.getByText("Your results will appear here.")).toBeVisible();
  await expect(page.getByTestId("reading-latest-band")).toContainText("No result yet");

  // Finish a Reading test with every answer blank, so every question type is weak.
  await page.goto("/reading/reading-sample-1/start");
  await page.getByRole("button", { name: "Start test" }).click();
  await expect(page).toHaveURL(/\/reading\/reading-sample-1\/test\?attempt=/);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  const band = (await page.getByTestId("result-band").textContent())?.trim() ?? "";
  expect(band).toMatch(/^\d(\.\d)?$/);

  await page.goto("/dashboard");
  await expect(page.getByTestId("overall-estimate")).toHaveText(band);
  await expect(page.getByTestId("reading-latest-band")).toContainText(band);
  await expect(page.getByTestId("practice-minutes")).toBeVisible();
  const results = page.getByRole("main").getByTestId("results-list");
  await expect(results.getByText("Rivers, Rooftops and Bees")).toBeVisible();
  const weak = page.getByTestId("weak-types");
  await expect(weak.getByRole("link", { name: /Practise this/ }).first()).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByRole("link", { name: "See all results" }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My reports");
  await expect(page.getByTestId("best-band")).toHaveText(band);
  await expect(page.getByTestId("tests-this-week")).toHaveText("1");
  await expect(page.getByRole("main").getByTestId("results-list").getByText("Rivers, Rooftops and Bees")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByLabel("Skill", { exact: true }).selectOption("writing");
  await page.getByRole("button", { name: "Show results" }).click();
  await expect(page).toHaveURL(/\/reports\?skill=writing&period=all$/);
  await expect(page.getByText("No results match these filters.")).toBeVisible();

  await page.getByLabel("Skill", { exact: true }).selectOption("reading");
  await page.getByLabel("Period", { exact: true }).selectOption("7");
  await page.getByRole("button", { name: "Show results" }).click();
  await expect(page.getByRole("main").getByTestId("results-list").getByText("Rivers, Rooftops and Bees")).toBeVisible();
});

test("reports page needs sign-in", async ({ page }) => {
  await page.goto("/reports");
  await expect(page).toHaveURL(/\/login/);
});
