import { expect, test, type Page } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

/** Selects the first word of at least `min` letters in the passage's first paragraph and returns it. */
async function selectPassageWord(page: Page, min = 6): Promise<string> {
  return page.evaluate((minLength) => {
    const paragraph = document.querySelector('[data-hkey="0:0"]');
    if (!paragraph) throw new Error("no passage paragraph");
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const match = new RegExp(`[A-Za-z]{${minLength},}`).exec(node.textContent ?? "");
      if (!match) continue;
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return match[0];
    }
    throw new Error("no long word in the paragraph");
  }, min);
}

test("student saves a word, studies flashcards, keeps a streak and edits goals", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await signInNewStudent(page, testInfo, "vocab");
  const main = page.getByRole("main");

  // Dashboard: no streak yet.
  await expect(main.getByTestId("dashboard-streak")).toHaveText("Start a streak today");

  // Save a word from a Reading passage in Practice mode.
  await page.goto("/reading/reading-sample-1/start");
  await main.getByRole("button", { name: "Start test" }).click();
  await expect(page).toHaveURL(/\/reading\/reading-sample-1\/test\?attempt=/);
  await expect(page.getByRole("button", { name: "Save word" })).toBeDisabled();
  const word = (await selectPassageWord(page)).toLowerCase();
  await page.getByRole("button", { name: "Save word" }).click();
  const saved = page.getByTestId("saved-word");
  await expect(saved).toContainText("Saved to My words", { timeout: 20_000 });
  await expect(saved).toContainText(`Test-mode meaning of "${word}"`);
  // Saving it again says it is already there.
  await selectPassageWord(page);
  await page.getByRole("button", { name: "Save word" }).click();
  await expect(saved).toContainText("already in My words");

  // Vocabulary home: decks and My words.
  await page.goto("/vocabulary");
  await expect(main.getByTestId("due-count")).toHaveText("0 cards due today");
  await expect(main.getByTestId("my-words")).toContainText(word);
  await expect(main.getByTestId("my-words")).toContainText(`"${word}" শব্দের পরীক্ষামূলক অর্থ।`);
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Study the Education deck: Good, Easy (keyboard), then Again.
  await main.getByRole("link", { name: "Study: Education: useful words (B2)" }).click();
  await expect(page).toHaveURL(/\/vocabulary\/review\?deck=education-b2$/);
  const card = main.getByTestId("flashcard");
  await expect(main.getByText("Card 1 of 10")).toBeVisible();
  await expect(card.getByTestId("flashcard-word")).toHaveText("curriculum");
  await expect(card.getByTestId("flashcard-answer")).toBeHidden();
  expect(await hasHorizontalScroll(page)).toBe(false);
  await main.getByRole("button", { name: "Show answer" }).click();
  await expect(card.getByTestId("flashcard-answer")).toContainText("পাঠ্যক্রম");
  await main.getByRole("button", { name: /^Good/ }).click();

  await expect(card.getByTestId("flashcard-word")).toHaveText("literacy");
  await page.keyboard.press("Space");
  await expect(card.getByTestId("flashcard-answer")).toBeVisible();
  await page.keyboard.press("4");

  await expect(card.getByTestId("flashcard-word")).toHaveText("tuition");
  await main.getByRole("button", { name: "Show answer" }).click();
  await main.getByRole("button", { name: /^Again/ }).click();
  await expect(card.getByTestId("flashcard-word")).toHaveText("vocational");

  // "Again" keeps the card due today; the others are due later.
  await page.goto("/vocabulary");
  await expect(main.getByTestId("due-count")).toHaveText("1 card due today");
  await expect(main.getByTestId("deck-education-b2")).toContainText("3 of 12 started · 1 due");
  await main.getByRole("link", { name: "Review due cards" }).click();
  await expect(card.getByTestId("flashcard-word")).toHaveText("tuition");
  await main.getByRole("button", { name: "Show answer" }).click();
  await main.getByRole("button", { name: /^Good/ }).click();
  await expect(main.getByTestId("session-done")).toHaveText("Session complete! You reviewed 1 cards.");

  // My words can be studied too.
  await page.goto("/vocabulary/review?deck=mine");
  await expect(card.getByTestId("flashcard-word")).toHaveText(word);

  // Four flashcard ratings (8 XP). The Reading test was never submitted, so it earns nothing.
  await page.goto("/dashboard");
  await expect(main.getByTestId("dashboard-streak")).toHaveText("1-day streak");
  await expect(main.getByTestId("dashboard-xp")).toHaveText("8 XP in total · 8 XP today");

  await main.getByRole("link", { name: "See your calendar" }).click();
  await expect(page).toHaveURL(/\/streak$/);
  await expect(main.getByTestId("xp-total")).toHaveText("8");
  await expect(main.getByTestId("streak-current")).toHaveText("1 day");
  await expect(main.locator('td[aria-current="date"]')).toHaveAttribute("data-active", "true");
  await expect(main.getByTestId("goal-questions")).toContainText("4 of 20");
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Edit the daily goals in Settings.
  await main.getByRole("link", { name: "Edit goals" }).click();
  await expect(page).toHaveURL(/\/settings#goals$/);
  await main.getByLabel("Questions a day").fill("4");
  await main.getByLabel("Practice minutes a day").fill("2");
  await main.getByRole("button", { name: "Save goals" }).click();
  // The browser's own range check stops a goal under 5 minutes before it reaches the server.
  expect(await main.getByLabel("Practice minutes a day").evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  await main.getByLabel("Practice minutes a day").fill("45");
  await main.getByRole("button", { name: "Save goals" }).click();
  await expect(main.getByText("Your goals are saved.")).toBeVisible();

  await page.goto("/streak");
  await expect(main.getByTestId("goal-minutes")).toContainText("of 45");
  await expect(main.getByTestId("goal-questions")).toContainText("4 of 4");
  await expect(main.getByTestId("goal-questions").getByLabel("Goal met")).toBeVisible();
});

test("a submitted Listening test shows XP and lets the student save words from the transcript", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signInNewStudent(page, testInfo, "transcript");
  const main = page.getByRole("main");

  await page.goto("/listening/listening-sample-1/start");
  await main.getByRole("button", { name: "Play test sound" }).click();
  await main.getByLabel("I can hear the sound clearly").check();
  await main.getByRole("button", { name: "Start test" }).click();
  await expect(page).toHaveURL(/\/listening\/listening-sample-1\/test\?attempt=/);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit now" }).click();
  await expect(page).toHaveURL(/\/results\/[0-9a-f-]{36}$/);
  await expect(main.getByTestId("xp-earned")).toHaveText("XP earned: +30 XP");

  await main.getByRole("tab", { name: "Transcript" }).click();
  const word = await page.evaluate(() => {
    const paragraph = [...document.querySelectorAll("[role=tabpanel] p")].find((p) => /[A-Za-z]{7,}/.test(p.textContent ?? ""));
    const node = paragraph?.firstChild;
    const match = /[A-Za-z]{7,}/.exec(node?.textContent ?? "");
    if (!node || !match) throw new Error("no word in the transcript");
    const range = document.createRange();
    range.setStart(node, match.index);
    range.setEnd(node, match.index + match[0].length);
    document.getSelection()?.removeAllRanges();
    document.getSelection()?.addRange(range);
    return match[0].toLowerCase();
  });
  await main.getByRole("button", { name: "Save word" }).click();
  await expect(main.getByTestId("saved-word")).toContainText("Saved to My words", { timeout: 20_000 });
  await page.goto("/vocabulary");
  await expect(main.getByTestId("my-words")).toContainText(word);
  expect(await hasHorizontalScroll(page)).toBe(false);
});
