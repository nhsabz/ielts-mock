import { expect, test, type Page } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

function words(n: number): string {
  return Array.from({ length: n }, (_, i) => `word${i + 1}`).join(" ");
}

/** Submits the open Reading, Listening or Writing screen and returns to the diagnostic. */
async function submitAndContinue(page: Page) {
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  const banner = page.getByRole("main").getByRole("complementary");
  await expect(banner).toContainText("This test is part of your diagnostic.");
  await banner.getByRole("link", { name: "Continue the diagnostic" }).click();
  await expect(page).toHaveURL(/\/diagnostic$/);
}

test("student takes the diagnostic, gets a study plan and ticks off today's task", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await signInNewStudent(page, testInfo, "diagnostic");
  const main = page.getByRole("main");

  await main.getByRole("link", { name: "Take the diagnostic" }).click();
  await expect(page).toHaveURL(/\/diagnostic$/);
  await main.getByRole("button", { name: "Start the diagnostic" }).click();
  await expect(main.getByText("0 of 5 sections done")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Grammar and vocabulary: answers are marked on the server, so the page holds no answer key.
  await main.getByRole("link", { name: "Start: Grammar and vocabulary" }).click();
  await expect(page).toHaveURL(/\/diagnostic\/grammar$/);
  expect(await hasHorizontalScroll(page)).toBe(false);
  for (let n = 1; n <= 10; n++) await main.getByRole("group", { name: `Question ${n}` }).getByRole("radio").first().check();
  await main.getByRole("button", { name: "Submit answers" }).click();
  await expect(main.getByText("1 of 5 sections done")).toBeVisible();

  await main.getByRole("button", { name: "Start: Reading" }).click();
  await expect(page).toHaveURL(/\/reading\/reading-sample-1\/test\?attempt=/, { timeout: 30_000 });
  await submitAndContinue(page);

  await main.getByRole("button", { name: "Start: Listening" }).click();
  await expect(page).toHaveURL(/\/listening\/listening-sample-1\/test\?attempt=/, { timeout: 30_000 });
  await submitAndContinue(page);

  await main.getByRole("button", { name: "Start: Writing" }).click();
  await expect(page).toHaveURL(/\/writing\/custom\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const answerTab = page.getByRole("tab", { name: "Answer" });
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeVisible();
  if (await answerTab.isVisible()) await answerTab.click();
  await page.getByLabel("Your answer to Task 2").fill(words(120));
  await submitAndContinue(page);
  await expect(main.getByText("4 of 5 sections done")).toBeVisible();

  // Speaking records straight away, so the microphone is checked on the hub first.
  const startSpeaking = main.getByRole("button", { name: "Start: Speaking" });
  await expect(startSpeaking).toBeDisabled();
  await main.getByRole("button", { name: "Record a test" }).click();
  await expect(main.getByTestId("mic-check-playback")).toBeVisible({ timeout: 15_000 });
  await main.getByRole("checkbox", { name: "I can hear my recording clearly" }).check();
  await startSpeaking.click();
  await expect(page).toHaveURL(/\/speaking\/custom\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(main.getByTestId("cue-card")).toContainText("Describe a skill you would like to learn");
  await main.getByRole("button", { name: "Start speaking now" }).click();
  await expect(main.getByTestId("record-clock")).toBeVisible();
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(main.getByText(/^Answer saved/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Finish" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await main.getByRole("complementary").getByRole("link", { name: "Continue the diagnostic" }).click();

  await expect(main.getByText("5 of 5 sections done")).toBeVisible();
  await main.getByRole("button", { name: "See my results" }).click();
  await expect(page).toHaveURL(/\/diagnostic\/result$/);
  await expect(main.getByTestId("diagnostic-grammar")).toContainText("of 10 correct");
  await expect(main.getByTestId("diagnostic-band-reading")).not.toContainText("Not taken");
  // Two seconds of speech is too short to grade, so there is no overall band yet.
  await expect(main.getByTestId("diagnostic-band-speaking")).toContainText("Not graded");
  await expect(main.getByTestId("diagnostic-overall")).toHaveText("–");
  await expect(main.getByTestId("weak-areas")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  // The mock provider writes the plan after the response; the page refreshes itself.
  await main.getByRole("button", { name: "Create my study plan" }).click();
  await expect(page).toHaveURL(/\/plan/);
  await expect(main.getByTestId("study-task").first()).toBeVisible({ timeout: 45_000 });
  await expect(main.getByRole("heading", { name: "Weekly goals" })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.goto("/dashboard");
  const today = main.getByTestId("todays-tasks");
  await expect(today.getByRole("heading", { name: "Today's tasks" })).toBeVisible();
  const box = today.getByRole("checkbox").first();
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(box).toBeChecked();
  await page.reload();
  await expect(main.getByTestId("todays-tasks").getByRole("checkbox").first()).toBeChecked();
  expect(await hasHorizontalScroll(page)).toBe(false);
});
