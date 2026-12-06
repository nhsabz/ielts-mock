import { expect, test } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

test("student takes a Reading practice test and sees the marked result", async ({ page }, testInfo) => {
  // Long flow, and the dev server compiles each new route on first visit.
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "reader");

  await page.goto("/reading");
  await expect(page.getByRole("heading", { name: "Reading tests" })).toBeVisible();
  await expect(page.getByText("Sample Reading Test 2: Work, Libraries and Bicycles")).toBeVisible();

  await page.getByLabel("Test type").selectOption("academic");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("Sample Reading Test 2: Work, Libraries and Bicycles")).toBeHidden();
  await page.getByRole("link", { name: /Rivers, Rooftops and Bees/ }).click();

  await expect(page).toHaveURL(/\/reading\/reading-sample-1\/start$/);
  await expect(page.getByRole("heading", { name: "Instructions" })).toBeVisible();
  await page.getByRole("button", { name: "Start test" }).click();
  await expect(page).toHaveURL(/\/reading\/reading-sample-1\/test\?attempt=/);

  const testUrl = page.url();
  const navigator = page.getByRole("navigation", { name: "Question navigator" });
  const questionsTab = page.getByRole("tab", { name: "Questions" });
  // Phones show one pane at a time; wait for the screen, then open the questions.
  const showQuestions = async () => {
    await expect(navigator).toBeVisible();
    if (await questionsTab.isVisible()) await questionsTab.click();
  };
  await showQuestions();

  const fullScreen = page.getByRole("button", { name: "Full screen" });
  await fullScreen.click();
  await expect(page.getByRole("button", { name: "Exit full screen" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect(fullScreen).toHaveAttribute("aria-pressed", "false");

  await page.locator('[data-question="1"]').getByRole("radio", { name: "TRUE" }).check();
  await page.getByLabel("Answer to question 4").fill("Compost ");
  await page.locator('[data-question="2"]').getByRole("button", { name: /Flag for review/ }).click();

  await expect(navigator.getByRole("button", { name: "Question 1, answered" })).toBeVisible();
  await expect(navigator.getByRole("button", { name: "Question 2, flagged" })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Answers survive a reload (device copy now, server autosave every 10 s).
  await page.reload();
  await showQuestions();
  await expect(page.getByLabel("Answer to question 4")).toHaveValue("Compost ");

  await navigator.getByRole("button", { name: /^Passage 3/ }).click();
  await expect(page.getByRole("heading", { name: "Questions 14–15" })).toBeVisible();

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("You have answered 2 of 15 questions.")).toBeVisible();
  await expect(dialog.getByText("1 questions are flagged for review.")).toBeVisible();
  await dialog.getByRole("button", { name: "Submit now" }).click();

  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("result-score")).toHaveText("2/15");
  await expect(page.getByTestId("result-band")).not.toHaveText("–");
  await expect(page.getByText(/This practice test has 15 questions/)).toBeVisible();

  await page.getByRole("tab", { name: "Answer sheet" }).click();
  const row4 = page.getByRole("row", { name: /^4 / });
  await expect(row4).toContainText("Compost");
  await expect(row4).toContainText("compost");
  expect(await hasHorizontalScroll(page)).toBe(false);

  // A submitted attempt can't be reopened; the test page sends you to the result.
  const resultUrl = page.url();
  await page.goto(testUrl);
  await expect(page).toHaveURL(resultUrl);

  await page.goto("/reading");
  await expect(page.getByText(/· Best band \d\.\d/)).toBeVisible();
});
