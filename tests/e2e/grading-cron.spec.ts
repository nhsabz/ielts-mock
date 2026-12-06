import { expect, test } from "@playwright/test";

test("the grading sweep needs the cron secret", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "API check; one viewport is enough");

  expect((await request.get("/api/cron/grade")).status()).toBe(401);
  expect((await request.get("/api/cron/grade", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);

  const ok = await request.get("/api/cron/grade", { headers: { authorization: "Bearer e2e-only-cron-secret" } });
  expect(ok.status()).toBe(200);
  expect(await ok.json()).toMatchObject({ requeued: expect.any(Number), queued: expect.any(Number), graded: expect.any(Number) });
});
