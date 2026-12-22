import { readFile } from "node:fs/promises";
import pkg from "../package.json" with { type: "json" };
import { APP } from "../src/app";
import { expect, heading, test } from "./test";

test("an unknown URL shows the not found page with a way home", async ({ page }) => {
  await page.goto("/does/not/exist");
  await expect(heading(page)).toHaveText("Page not found");
  await expect(page).toHaveTitle(`Page not found · ${APP.name}`);
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(heading(page)).not.toHaveText("Page not found");
  await expect(page).toHaveTitle(APP.name);
  await page.goBack();
  await expect(page).toHaveTitle(`Page not found · ${APP.name}`);
});

test("each page moves the focus to its title, and Back returns", async ({ page }) => {
  await page.goto("/");
  await expect(heading(page)).toBeVisible();
  await expect(heading(page)).not.toBeFocused(); // A page load is announced by itself.

  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page).toHaveTitle(`Settings · ${APP.name}`);
  await expect(heading(page)).toHaveText("Settings");
  await expect(heading(page)).toBeFocused();
  await expect(page.getByRole("link", { name: "Settings" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("region", { name: "About" })).toContainText(pkg.version);

  await page.goBack();
  await expect(page).toHaveTitle(APP.name);
  await expect(heading(page)).toBeFocused();
});

test("a new app starts blank, with working settings", async ({ page }) => {
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export data" }).click();
  const backup = await (await downloading).path();
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import data" }).click();
  await (
    await choosing
  ).setFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: await readFile(backup),
  });
  await expect(page.getByText("already up to date")).toBeVisible();
  await page.getByRole("button", { name: "Erase data" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Erase everything" }).click();
  await expect(page.getByText("Data erased from this device")).toBeVisible();
});

test("the first Tab offers to skip the navigation", async ({ page }) => {
  await page.goto("/settings");
  await expect(heading(page)).toBeVisible();
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).not.toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "System" })).toBeFocused();
});

test("animations stop for people who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/settings");
  const duration = await page
    .getByRole("link", { name: "Settings" })
    .evaluate((link) => Number.parseFloat(getComputedStyle(link).transitionDuration));
  expect(duration).toBeLessThan(0.001);
});

test.describe("with a page that cannot be downloaded", () => {
  test.use({ serviceWorkers: "block" });

  test("shows the error page, which recovers on reload", async ({ page, problems }) => {
    await page.goto("/");
    await expect(heading(page)).toBeVisible();
    // Only the files of the other pages: the router first reloads the app, which must start.
    const loaded = await page.evaluate(() =>
      performance.getEntriesByType("resource").map(({ name }) => name),
    );
    await page.route("**/assets/*.js", (route) =>
      loaded.includes(route.request().url()) ? route.continue() : route.abort(),
    );
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(heading(page)).toHaveText("Something went wrong");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    problems.length = 0; // React logs the error it caught.

    await page.unroute("**/assets/*.js");
    await page.getByRole("button", { name: "Reload the app" }).click();
    await expect(heading(page)).toHaveText("Settings");
  });
});
