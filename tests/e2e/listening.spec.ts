import { expect, type Page, test } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

async function openStart(page: Page, title: RegExp) {
  await page.goto("/listening");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Listening tests" })).toBeVisible();
  await main.getByRole("link", { name: title }).click();
  await expect(main.getByRole("heading", { name: "Sound check" })).toBeVisible();
  return main;
}

/** Waits until the Exam audio element is playing, then jumps to just before the end of the part. */
async function skipToEndOfPart(page: Page) {
  const audio = page.getByTestId("exam-player").locator("audio");
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => !el.paused && el.duration > 1)).toBe(true);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = el.duration - 0.3;
  });
}

test("student takes a Listening practice test and reads the transcript", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "listener");
  const main = await openStart(page, /Courses, Parks and Coral/);

  // The sound check must be confirmed before the test can start.
  const begin = main.getByRole("button", { name: "Start test" });
  await expect(begin).toBeDisabled();
  await main.getByRole("button", { name: "Play test sound" }).click();
  await main.getByRole("slider", { name: "Volume" }).fill("60");
  await main.getByLabel("I can hear the sound clearly").check();
  await expect(main.getByText(/each part plays once/)).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
  await begin.click();
  await expect(page).toHaveURL(/\/listening\/listening-sample-1\/test\?attempt=/);

  const player = page.getByTestId("practice-player");
  await player.getByRole("button", { name: "Play Part 1" }).click();
  await expect(player.getByRole("button", { name: "Pause Part 1" })).toBeVisible();
  await player.getByRole("button", { name: "Forward 10 seconds" }).click();
  await expect.poll(() => player.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(9);
  await player.getByLabel("Speed").selectOption("1.5");
  await expect.poll(() => player.locator("audio").evaluate((el: HTMLAudioElement) => el.playbackRate)).toBe(1.5);
  await player.getByRole("button", { name: "Pause Part 1" }).click();

  await page.getByLabel("Answer to question 1").fill("hassan");
  await page.getByLabel("Answer to question 2").fill("Tusday"); // spelling must be exact
  expect(await hasHorizontalScroll(page)).toBe(false);

  const navigator = page.getByRole("navigation", { name: "Question navigator" });
  await navigator.getByRole("button", { name: /^Part 2/ }).click();
  await expect(player.getByRole("button", { name: "Play Part 2" })).toBeVisible();

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("You have answered 2 of 13 questions.")).toBeVisible();
  await dialog.getByRole("button", { name: "Submit now" }).click();

  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  const result = page.getByRole("main");
  await expect(result.getByTestId("result-score")).toHaveText("1/13");
  await expect(result.getByText("By part")).toBeVisible();

  await result.getByRole("tab", { name: "Transcript" }).click();
  await expect(result.getByRole("heading", { name: "Part 1" })).toBeVisible();
  await expect(result.getByText(/City Music School/)).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.goto("/listening");
  await expect(page.getByRole("main").getByText(/· Best band \d\.\d/)).toBeVisible();
});

test("Exam mode plays each part once, survives a reload and ends with a review", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await signInNewStudent(page, testInfo, "listen-exam");
  const main = await openStart(page, /Flats, Museums and Sleep/);
  await main.getByText("Exam", { exact: true }).click();
  await main.getByLabel("I can hear the sound clearly").check();
  await main.getByRole("button", { name: "Start test" }).click();
  await expect(page).toHaveURL(/\/listening\/listening-sample-2\/test\?attempt=/);

  const player = page.getByTestId("exam-player");
  await expect(player.getByText("Ready: Part 1")).toBeVisible();
  // Exam mode offers no pause, skip or speed controls.
  await expect(page.getByLabel("Speed")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Forward 10 seconds" })).toHaveCount(0);

  await player.getByRole("button", { name: "Start the recording" }).click();
  await expect(player.getByText("Now playing: Part 1")).toBeVisible();
  await page.getByLabel("Answer to question 1").fill("600");
  await skipToEndOfPart(page);
  await expect(player.getByText("Now playing: Part 2")).toBeVisible();
  // The questions follow the recording.
  await expect(page.getByRole("heading", { name: "Part 2", exact: true })).toBeVisible();

  // After a reload the recording carries on from Part 2 instead of starting again.
  await page.reload();
  await expect(player.getByText("Ready: Part 2")).toBeVisible();
  await player.getByRole("button", { name: "Resume the recording" }).click();
  for (let next = 3; next <= 4; next += 1) {
    await skipToEndOfPart(page);
    await expect(player.getByText(`Now playing: Part ${next}`)).toBeVisible();
  }
  await skipToEndOfPart(page);

  await expect(page.getByTestId("exam-audio-done")).toBeVisible();
  await expect(page.getByTestId("review-banner")).toContainText("left to check your answers");
  expect(await hasHorizontalScroll(page)).toBe(false);

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("main").getByTestId("result-score")).toHaveText("1/10");
});
