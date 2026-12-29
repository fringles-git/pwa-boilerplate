import { expect, test } from "./test";

test("the app is shared with the device's own dialog", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.share = async (data) => {
      document.body.dataset.shared = data?.url;
    };
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Share the app" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-shared", /^http:\/\/localhost:\d+\/$/);
});

test("without one, the link is copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    delete (Navigator.prototype as Partial<Navigator>).share;
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Share the app" }).click();
  await expect(page.getByText("Link copied.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL("/", page.url()).href,
  );
});
