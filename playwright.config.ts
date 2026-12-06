import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  // The dev server compiles each route on its first visit, which can take several seconds.
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
    // Speaking tests record from Chrome's fake microphone (a steady beep) without a permission prompt.
    permissions: ["microphone"],
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // CLAUDE.md: every page must work on a 360px-wide phone.
    { name: "phone-360", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    // Mock auth replaces Supabase so the test needs no real project or inbox.
    command: `pnpm exec next dev --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      E2E_MOCK_AUTH: "1",
      NEXT_PUBLIC_SITE_URL: baseURL,
      // Test-only secret so the Settings "own key" flow can encrypt in e2e tests.
      API_KEY_ENCRYPTION_SECRET: "e2e-only-not-a-real-secret",
      CRON_SECRET: "e2e-only-cron-secret",
      // Small, so the tutor test can reach the daily limit.
      TUTOR_DAILY_LIMIT: "3",
    },
  },
});
