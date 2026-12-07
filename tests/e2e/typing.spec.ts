import { expect, test } from "@playwright/test";
import { hasHorizontalScroll } from "./helpers";

test("anyone can test their typing speed and see what it means for Writing", async ({ page }) => {
  await page.goto("/typing");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Typing test");
  await expect(page.getByTestId("typing-time")).toHaveText("01:00");
  expect(await hasHorizontalScroll(page)).toBe(false);

  const text = (await page.getByTestId("typing-text").textContent()) ?? "";
  const input = page.getByLabel("Type the text above");
  // One deliberate mistake ("X"), then the rest typed correctly.
  await input.pressSequentially(`X${text.slice(1, 40)}`, { delay: 5 });
  await expect(page.getByTestId("typing-accuracy")).toHaveText("97.5%");
  // The live speed waits a few seconds so the first letters don't show a silly number.
  await expect(page.getByTestId("typing-wpm")).toHaveText("–");

  // Typing the whole text ends the test straight away.
  await input.fill(text);
  const result = page.getByTestId("typing-result");
  await expect(result).toBeVisible();
  await expect(result).toContainText("WPM");
  await expect(result).toContainText("400 words of Task 1 and Task 2");
  await expect(input).toHaveAttribute("readonly", "");

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(result).toBeHidden();
  await expect(page.getByTestId("typing-accuracy")).toHaveText("–");

  await expect(page.getByRole("link", { name: /Open Monkeytype/ })).toHaveAttribute("href", "https://monkeytype.com");
});
