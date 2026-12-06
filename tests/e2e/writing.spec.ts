import { expect, test, type Page } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

// A 1×1 transparent PNG, standing in for a chart the student uploads.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

function words(n: number): string {
  return Array.from({ length: n }, (_, i) => `word${i + 1}`).join(" ");
}

/** On phones the answer box is on its own tab. */
async function showAnswer(page: Page) {
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeVisible();
  const answerTab = page.getByRole("tab", { name: "Answer" });
  if (await answerTab.isVisible()) await answerTab.click();
}

test("student writes both tasks, autosave keeps them, and submits", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "writer");

  await page.goto("/writing");
  await expect(page.getByRole("heading", { name: "Writing tests" })).toBeVisible();
  await page.getByRole("link", { name: /Internet Use and Online Learning/ }).click();
  await expect(page).toHaveURL(/\/writing\/writing-sample-1\/start$/);
  await expect(page.getByRole("radio", { name: /Timed/ })).toBeVisible();
  await page.getByRole("radio", { name: /Untimed/ }).click();
  await page.getByRole("button", { name: "Start test" }).click();
  await expect(page).toHaveURL(/\/writing\/writing-sample-1\/test\?attempt=/);
  // Sample answers stay on the server until the essays are submitted.
  expect(await page.content()).not.toContain("sevenfold");

  const questionTab = page.getByRole("tab", { name: "Question" });
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeVisible();
  if (await questionTab.isVisible()) await questionTab.click();
  await expect(page.getByRole("img", { name: "Chart or diagram for Task 1" })).toBeVisible();

  await showAnswer(page);
  await page.getByLabel("Your answer to Task 1").fill("The chart shows a well-known rise, from 40% to 85%.");
  await expect(page.getByTestId("word-count")).toHaveText("10 / 150 words");

  await page.getByRole("tab", { name: /^Task 2/ }).click();
  await showAnswer(page);
  await page.getByLabel("Your answer to Task 2").fill(words(260));
  await expect(page.getByTestId("word-count")).toHaveText("260 / 250 words");
  await expect(page.getByText("Minimum reached")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Server autosave runs every 10 s. After it, the essays survive even without the device copy.
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await showAnswer(page);
  await expect(page.getByLabel("Your answer to Task 1")).toHaveValue(/well-known rise/);

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Task 1: 10 words")).toBeVisible();
  await expect(dialog.getByText("Task 1 is below the 150-word minimum.")).toBeVisible();
  await expect(dialog.getByText("Task 2: 260 words")).toBeVisible();
  await dialog.getByRole("button", { name: "Submit now" }).click();

  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Your essays are submitted.")).toBeVisible();
  await expect(page.getByTestId("task1-words")).toHaveText("10 words");
  await expect(page.getByTestId("task2-words")).toHaveText("260 words");
  await expect(page.getByText("Below the 150-word minimum", { exact: true })).toBeVisible();
  await expect(page.getByTestId("task1-status")).toHaveText("Too short to grade");

  // The mock grader runs after the response; the page refreshes itself until the grade is in.
  await expect(page.getByTestId("task2-band")).toHaveText("6.5", { timeout: 30_000 });
  await expect(page.getByTestId("task2-status")).toHaveText("Graded");
  // Task 1 (too short) counts as 0, Task 2 counts double: (0 + 2 × 6.5) / 3 = 4.33 → 4.5.
  await expect(page.getByTestId("writing-band")).toHaveText("4.5");
  await expect(page.getByRole("heading", { name: "Top 3 things to fix" })).toBeVisible();
  await expect(page.getByText("পরীক্ষামূলক ব্যাখ্যা 1।")).toBeVisible();
  await expect(page.getByText("Task Response", { exact: true })).toBeVisible();

  const essay = page.getByTestId("task2-annotated");
  await essay.getByRole("button", { name: "word1 word2 word3" }).click();
  const detail = page.getByTestId("task2-error-detail");
  await expect(detail.getByText("word1 word2 word3 (corrected)")).toBeVisible();
  await expect(detail.getByText("Test-mode error.")).toBeVisible();
  await expect(page.getByText(/Graded by mock \(mock-grader\)/)).toBeVisible();

  // The sample answer is shown only now, after submitting.
  await page.getByText("Sample answer", { exact: true }).click();
  await expect(page.getByTestId("task1-model-answer")).toContainText("Country B's rate increased sevenfold");
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("student writes about their own Task 1 question with a chart", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "custom-writer");

  await page.goto("/writing");
  await page.getByRole("link", { name: /Write about your own question/ }).click();
  await expect(page).toHaveURL(/\/writing\/custom$/);

  await page.getByRole("radio", { name: /Task 1/ }).click();
  await page.getByLabel("Question", { exact: true }).fill("Too short");
  await page.getByRole("button", { name: "Start writing" }).click();
  // The browser blocks a too-short question before it reaches the server (which checks again).
  await expect(page).toHaveURL(/\/writing\/custom$/);
  const tooShort = await page
    .getByLabel("Question", { exact: true })
    .evaluate((el: HTMLTextAreaElement) => el.validity.tooShort);
  expect(tooShort).toBe(true);

  const prompt = "The graph below shows rice production in Bangladesh from 2000 to 2020. Summarise the information.";
  await page.getByRole("radio", { name: /Task 1/ }).click();
  await page.getByLabel("Question", { exact: true }).fill(prompt);
  await page.getByLabel(/Chart or diagram/).setInputFiles({ name: "rice.png", mimeType: "image/png", buffer: PNG_1X1 });
  await page.getByRole("button", { name: "Start writing" }).click();

  await expect(page).toHaveURL(/\/writing\/custom\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Custom Task 1");
  await expect(page.getByRole("tab", { name: /^Task 2/ })).toHaveCount(0);
  const questionTab = page.getByRole("tab", { name: "Question" });
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeVisible();
  if (await questionTab.isVisible()) await questionTab.click();
  await expect(page.getByText(prompt)).toBeVisible();
  await expect(page.getByRole("img", { name: "Chart or diagram for Task 1" })).toBeVisible();

  await showAnswer(page);
  await page.getByLabel("Your answer to Task 1").fill(words(155));
  await expect(page.getByText("Minimum reached")).toBeVisible();

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();

  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Custom Task 1");
  await expect(page.getByTestId("task1-words")).toHaveText("155 words");
  // Earlier pages stay mounted but hidden (Cache Components), so pick the visible one.
  const details = page.locator("details").filter({ visible: true });
  await details.locator("summary").filter({ hasText: "Question" }).click();
  await expect(details.getByText(prompt)).toBeVisible();
  await expect(details.getByRole("img", { name: "Chart or diagram for Task 1" })).toBeVisible();

  // 155 words: the mock grader gives 6, 6, 5.5, 6 → 5.875 → 6.0. Task 1 alone is the Writing band.
  await expect(page.getByTestId("task1-band")).toHaveText("6.0", { timeout: 30_000 });
  await expect(page.getByTestId("writing-band")).toHaveText("6.0");
  await expect(page.getByText("Task Achievement", { exact: true })).toBeVisible();
});

test("student saves and removes their own AI key", async ({ page }, testInfo) => {
  await signInNewStudent(page, testInfo, "own-key");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByTestId("own-key-status")).toHaveText("No key saved. The shared free keys are used.");

  await page.getByLabel("API key").fill("short");
  await page.getByRole("button", { name: "Save key" }).click();
  await expect(page.getByText("That key looks too short. Paste the whole key.")).toBeVisible();

  await page.getByLabel("Provider").selectOption("openrouter");
  await page.getByLabel("API key").fill("sk-or-v1-test-key-not-real-abcd1234");
  await page.getByRole("button", { name: "Save key" }).click();
  await expect(page.getByText("Your key is saved.")).toBeVisible();
  await expect(page.getByTestId("own-key-status")).toHaveText("Saved key: OpenRouter, ending in …1234");
  // The key itself is never sent back to the page.
  expect(await page.content()).not.toContain("not-real");
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByRole("button", { name: "Remove key" }).click();
  await expect(page.getByText("Your key is removed.")).toBeVisible();
  await expect(page.getByTestId("own-key-status")).toHaveText("No key saved. The shared free keys are used.");
});
