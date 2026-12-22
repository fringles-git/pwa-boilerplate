import { expect, test } from "./test";

test("the page is served with a policy that refuses other inline scripts", async ({
  page,
  problems,
}) => {
  const response = await page.goto("/");
  const policy = response?.headers()["content-security-policy"];
  expect(policy).toMatch(/script-src 'self' 'sha256-[^']+';/);

  await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "document.body.dataset.injected = ''";
    document.body.append(script);
  });
  await expect(page.locator("body[data-injected]")).toHaveCount(0);
  await expect.poll(() => problems.length).toBeGreaterThan(0);
  problems.length = 0;
});

test("missing files are not answered with the page", async ({ request }) => {
  expect((await request.get("/assets/old-chunk.js")).status()).toBe(404);
  expect((await request.get("/api/unknown")).status()).toBe(404);
  // Sync has no server in production until the app brings its own.
  expect((await request.post("/api/sync", { data: {} })).status()).toBe(404);
  expect((await request.get("/any/page")).headers()["cache-control"]).toBe("no-cache");
});
