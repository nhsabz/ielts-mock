import { expect, test, type Page } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

// Chrome's fake microphone (see playwright.config.ts) plays a steady beep, so every recording has sound.

/** Records the 5-second mic test, checks it plays back, and confirms it. */
async function passMicCheck(page: Page) {
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Record a test" }).click();
  await expect(main.getByTestId("mic-check-playback")).toBeVisible({ timeout: 15_000 });
  await main.getByRole("checkbox", { name: "I can hear my recording clearly" }).check();
}

/** Records the current answer for about `seconds` and waits until it is saved. */
async function recordFor(page: Page, seconds: number) {
  const main = page.getByRole("main");
  await expect(main.getByTestId("record-clock")).toBeVisible();
  await page.waitForTimeout(seconds * 1000);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(main.getByText(/^Answer saved/)).toBeVisible({ timeout: 15_000 });
  await expect(main.getByTestId("answer-playback")).toBeVisible();
}

test("student checks the mic, records answers and gets a Speaking band", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await signInNewStudent(page, testInfo, "speaker");

  await page.goto("/speaking");
  await expect(page.getByRole("heading", { name: "Speaking tests" })).toBeVisible();
  await page.getByRole("link", { name: /Home Town and a Useful Skill/ }).click();
  await expect(page).toHaveURL(/\/speaking\/speaking-sample-1\/start$/);

  const begin = page.getByRole("main").getByRole("button", { name: "Start test" });
  await expect(begin).toBeDisabled();
  await passMicCheck(page);
  await expect(begin).toBeEnabled();
  expect(await hasHorizontalScroll(page)).toBe(false);
  await begin.click();
  await expect(page).toHaveURL(/\/speaking\/speaking-sample-1\/test\?attempt=/);

  // Part 1, question 1: a short answer.
  const main = page.getByRole("main");
  await expect(main.getByTestId("speaking-question")).toHaveText("Where is your home town?");
  await main.getByRole("button", { name: "Start recording" }).click();
  await recordFor(page, 3);
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Skip the rest of Part 1 to the cue card.
  await page.getByRole("button", { name: "Next question" }).click();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Skip" }).click();
  await expect(main.getByTestId("cue-card")).toContainText("Describe a useful skill");
  await expect(main.getByTestId("prep-timer")).toBeVisible();
  await main.getByLabel("Your notes (not saved or graded)").fill("bike, my uncle, freedom");
  await main.getByRole("button", { name: "Start speaking now" }).click();
  await recordFor(page, 19);

  // A reload keeps the saved answers.
  await page.reload();
  await expect(page.getByText(/2 answered/)).toBeVisible();

  await page.getByRole("button", { name: "Finish" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/You have answered 2 of \d+ questions/)).toBeVisible();
  await dialog.getByRole("button", { name: "Submit now" }).click();

  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  // The mock grader listens to the audio, so pronunciation is assessed.
  await expect(page.getByTestId("speaking-band")).toHaveText("6.0", { timeout: 45_000 });
  const result = page.getByRole("main");
  await expect(result.getByTestId("criterion-pronunciation")).toContainText("6.5");
  await expect(result.getByTestId("criterion-fluencyCoherence")).toContainText("6.0");
  await expect(result.getByRole("heading", { name: "Top 3 things to fix" })).toBeVisible();
  await expect(result.getByRole("heading", { name: "Better ways to say it" })).toBeVisible();
  await expect(result.getByTestId("answer-p1-0").getByLabel("Play your answer")).toBeVisible();
  await expect(result.getByTestId("answer-p2-0")).toContainText("I goes there every day");
  expect(await hasHorizontalScroll(page)).toBe(false);
});

test("student practises a custom cue card; a very short answer is not graded", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "cue");

  await page.goto("/speaking");
  await page.getByRole("link", { name: "Practise your own cue card" }).click();
  await expect(page).toHaveURL(/\/speaking\/custom$/);
  const main = page.getByRole("main");
  await main.getByLabel("Topic").fill("short");
  await main.getByLabel("Points to cover (optional)").fill("- who you helped\n- what you did");
  await passMicCheck(page);
  await main.getByRole("button", { name: "Start practising" }).click();
  // The browser's own length check stops a too-short topic before it reaches the server.
  await expect(page).toHaveURL(/\/speaking\/custom$/);
  expect(await main.getByLabel("Topic").evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);

  await main.getByLabel("Topic").fill("Describe a time you helped a neighbour.");
  await main.getByRole("button", { name: "Start practising" }).click();
  // The first visit compiles the test route, which is slow when many tests share the dev server.
  await expect(page).toHaveURL(/\/speaking\/custom\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  const card = page.getByRole("main").getByTestId("cue-card");
  await expect(card).toContainText("Describe a time you helped a neighbour.");
  await expect(card).toContainText("what you did");
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByRole("main").getByRole("button", { name: "Start speaking now" }).click();
  await recordFor(page, 2);
  await page.getByRole("button", { name: "Finish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();

  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("speaking-status")).toHaveText("Too short to grade");
  await expect(page.getByRole("main").getByText(/under 20 seconds of speech/)).toBeVisible();
});
