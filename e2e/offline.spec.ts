import { expect, heading, readyOffline, test } from "./test";

test("the service worker leaves server addresses to the server", async ({ page }) => {
  await page.goto("/");
  await readyOffline(page);
  expect((await page.goto("/settings"))?.fromServiceWorker()).toBe(true);
  expect((await page.goto("/api/callback"))?.fromServiceWorker()).toBe(false);
});

test("the installed app starts offline, on any page, with its icons", async ({ context, page }) => {
  await page.goto("/does/not/exist");
  await readyOffline(page);

  await context.setOffline(true);
  await page.reload();
  await expect(heading(page)).toHaveText("Page not found");
  await expect(page.getByRole("banner").getByText("Offline")).toBeVisible();

  // This page's chunk was never requested before going offline.
  await page.goto("/settings");
  await expect(heading(page)).toHaveText("Settings");

  const statuses = await page.evaluate(async () => {
    const urls = ["/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/icon.svg"];
    return Promise.all(urls.map(async (url) => (await fetch(url)).status));
  });
  expect(statuses).toEqual([200, 200, 200, 200]);

  await context.setOffline(false);
  await expect(page.getByRole("banner").getByText("Offline")).toBeHidden();
});
