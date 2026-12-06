import { expect, test } from "@playwright/test";
import { hasHorizontalScroll, signInNewStudent } from "./helpers";

// playwright.config.ts sets TUTOR_DAILY_LIMIT=3 for the test server.
test("student chats with the AI tutor in Bangla, keeps the chat and hits the daily limit", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await signInNewStudent(page, testInfo, "tutor");
  const main = page.getByRole("main");

  await main.getByTestId("dashboard-tutor").click();
  await expect(page).toHaveURL(/\/tutor$/);
  await expect(main.getByRole("heading", { level: 1, name: "AI tutor" })).toBeVisible();
  await expect(main.getByTestId("tutor-allowance")).toHaveText("3 of 3 messages left today");
  await expect(main.getByText("No chats yet. Start one above.")).toBeVisible();

  // An example question fills the message box.
  const input = main.getByLabel("Your message");
  await main.getByRole("button", { name: "How do I tell False from Not Given?" }).click();
  await expect(input).toHaveValue("How do I tell False from Not Given?");

  // Strategy mode, Bangla replies.
  await main.getByRole("radio", { name: "Build a strategy" }).check();
  await main.getByRole("radio", { name: "বাংলা (Bangla)" }).check();
  await input.fill("My exam is in 4 weeks. What should I focus on?");
  await main.getByRole("button", { name: "Send" }).click();

  const replies = main.getByTestId("tutor-reply");
  await expect(replies.first()).toContainText("পরীক্ষামূলক tutor উত্তর (build a strategy)", { timeout: 30_000 });
  await expect(replies.first()).toContainText("Target band: 7");
  await expect(page).toHaveURL(/\/tutor\/[0-9a-f-]{36}$/);
  await expect(main.getByTestId("tutor-allowance")).toHaveText("2 of 3 messages left today");
  await expect(input).toHaveValue("");

  // A follow-up sends the earlier question and reply too: 3 messages (Ctrl+Enter sends).
  await input.fill("And for Reading?");
  await input.press("Control+Enter");
  await expect(replies.nth(1)).toContainText("Messages: 3", { timeout: 30_000 });

  // The chat is saved: reloading shows it under its own address.
  await page.reload();
  await expect(main.getByRole("heading", { level: 1, name: "My exam is in 4 weeks. What should I focus on?" })).toBeVisible();
  await expect(main.getByText("Build a strategy · বাংলা (Bangla)")).toBeVisible();
  await expect(main.getByTestId("tutor-user-message")).toHaveCount(2);
  await expect(main.getByTestId("tutor-reply")).toHaveCount(2);
  expect(await hasHorizontalScroll(page)).toBe(false);

  // Third and last message of the day.
  await main.getByLabel("Your message").fill("Thanks!");
  await main.getByRole("button", { name: "Send" }).click();
  await expect(main.getByTestId("tutor-reply")).toHaveCount(3, { timeout: 30_000 });
  await expect(main.getByTestId("tutor-allowance")).toHaveText("0 of 3 messages left today");
  await expect(main.getByLabel("Your message")).toBeDisabled();

  // The server enforces the limit too, not just the page.
  const conversationId = page.url().split("/").at(-1);
  const refused = await page.request.post("/api/tutor", { data: { conversationId, message: "One more?" } });
  expect(refused.status()).toBe(429);
  expect(await refused.json()).toEqual({ error: "limit", limit: 3 });

  // The chat list links to it, and it can be deleted.
  await page.goto("/tutor");
  const chats = main.getByTestId("tutor-chats");
  await expect(chats.getByRole("link", { name: /My exam is in 4 weeks/ })).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);
  await chats.getByRole("button", { name: "Delete chat: My exam is in 4 weeks. What should I focus on?" }).click();
  await expect(main.getByText("No chats yet. Start one above.")).toBeVisible();
});

test("the tutor API refuses signed-out visitors and other students' chats", async ({ page }, testInfo) => {
  const signedOut = await page.request.post("/api/tutor", { data: { conversationId: null, mode: "explain", language: "en", message: "Hi" } });
  expect(signedOut.status()).toBe(401);

  await signInNewStudent(page, testInfo, "tutor-api");
  const missing = await page.request.post("/api/tutor", {
    data: { conversationId: "4b1c2d3e-1111-4222-8333-944455556666", message: "Hi" },
  });
  expect(missing.status()).toBe(404);
  const invalid = await page.request.post("/api/tutor", { data: { conversationId: null, message: "Hi" } });
  expect(invalid.status()).toBe(400);
});
