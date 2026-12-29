import type { Page } from "@playwright/test";
import { expect, heading, test } from "./test";

/** Browsers decide when to fire this event, and not in tests. */
async function offerInstall(page: Page, outcome: "accepted" | "dismissed") {
  await expect(heading(page)).toBeVisible();
  await page.evaluate((outcome) => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    const prompt = async () => {
      document.body.dataset.prompted = "";
      return { outcome };
    };
    window.dispatchEvent(Object.assign(event, { prompt }));
    if (!event.defaultPrevented) throw new Error("The browser would show its own banner");
  }, outcome);
}

test("the invitation opens the browser's install dialog", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
  await offerInstall(page, "accepted");
  await page.getByRole("button", { name: "Install app" }).click();
  await expect(page.locator("body[data-prompted]")).toBeAttached();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByText("The app is installed.")).toBeVisible();
});

test("once dismissed, it stays away but the settings keep the offer", async ({ page }) => {
  await page.goto("/");
  await offerInstall(page, "dismissed");
  await page.getByRole("button", { name: "Dismiss install invitation" }).click();
  await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();

  await page.reload();
  await offerInstall(page, "dismissed");
  await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Install app" }).click();
  await expect(page.locator("body[data-prompted]")).toBeAttached();
});

test.describe("on an iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/604.1" });

  test("explains the Share menu, since the page cannot open a dialog", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Add to Home Screen")).toBeVisible();
    await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
  });
});

for (const mode of ["standalone", "minimal-ui"]) {
  test(`knows it is installed in a ${mode} window`, async ({ page }) => {
    // Chromium cannot emulate the display mode.
    await page.addInitScript((mode) => {
      const matchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        matchMedia(query === `(display-mode: ${mode})` ? "all" : query);
    }, mode);
    await page.goto("/settings");
    await expect(page.getByText("The app is installed.")).toBeVisible();
  });
}
