import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import pkg from "../package.json" with { type: "json" };
import { APP } from "../src/app";
import { expect, heading, horizontalOverflow, test } from "./test";

test.describe("pages", () => {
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
});

test.describe("layout", () => {
  const background = (page: Page) =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  /** A CSS color as the screen shows it. */
  const toHex = (page: Page, color: string) =>
    page.evaluate((color) => {
      const context = document.createElement("canvas").getContext("2d")!;
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      return `#${[red, green, blue].map((value) => value!.toString(16).padStart(2, "0")).join("")}`;
    }, color);

  test("the theme toggle changes the page colors and is remembered", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/settings");
    await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
    const dark = await background(page);

    await page.getByRole("radio", { name: "Light" }).click();
    await expect.poll(() => background(page)).not.toBe(dark);
    const light = await background(page);

    await page.reload();
    await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
    expect(await background(page)).toBe(light);

    await page.getByRole("radio", { name: "Dark" }).click();
    await expect.poll(() => background(page)).toBe(dark);
  });

  test("a theme chosen in one tab applies to the others", async ({ context, page }) => {
    const other = await context.newPage();
    for (const tab of [page, other]) {
      await tab.emulateMedia({ colorScheme: "light" });
      await tab.goto("/settings");
    }
    const light = await background(other);
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(other.getByRole("radio", { name: "Dark" })).toBeChecked();
    await expect.poll(() => background(other)).not.toBe(light);
  });

  test("a forced theme applies before the app's script runs", async ({ page, problems }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/settings");
    const light = await background(page);
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect.poll(() => background(page)).not.toBe(light);
    const dark = await background(page);

    await page.addInitScript(() => {
      // Keeps the app from starting, so only index.html can set the theme.
      document.getElementById = () => null;
    });
    await page.reload();
    await expect(page.locator("#root")).toBeEmpty();
    expect(await background(page)).toBe(dark);
    problems.length = 0; // The app says that it could not start.
  });

  test("the system theme follows the device", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const light = await background(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => background(page)).not.toBe(light);
  });

  test("the browser's bars have the color of the page", async ({ page }) => {
    await page.goto("/settings");
    for (const scheme of ["Light", "Dark"] as const) {
      await page.getByRole("radio", { name: scheme }).click();
      const color = APP.colors[scheme === "Light" ? "light" : "dark"];
      await expect.poll(async () => toHex(page, await background(page))).toBe(color);
      for (const meta of await page.locator('meta[name="theme-color"]').all()) {
        await expect(meta).toHaveAttribute("content", color);
      }
    }
  });

  for (const width of [320, 768, 1280]) {
    for (const path of ["/", "/settings"]) {
      test(`no horizontal scrolling on ${path} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 700 });
        await page.goto(path);
        await expect(heading(page)).toBeVisible();
        expect(await horizontalOverflow(page)).toBe(0);
      });
    }
  }

  test.describe("with a finger", () => {
    test.use({ hasTouch: true, isMobile: true });

    test("buttons are at least 44px high", async ({ page }) => {
      await page.goto("/settings");
      await expect(heading(page)).toBeVisible();
      for (const button of await page.locator("main button:visible").all()) {
        expect(
          (await button.boundingBox())!.height,
          await button.innerText(),
        ).toBeGreaterThanOrEqual(44);
      }
    });
  });

  test("the page stays clear of the window's buttons when the app draws the title bar", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(heading(page)).toBeVisible();
    // Browsers only set the size of the title bar in an installed app.
    await page.addStyleTag({ content: ":root { --title-bar: 33px !important }" });
    for (const scroll of [0, 300]) {
      await page.evaluate((top) => window.scrollTo(0, top), scroll);
      expect((await page.locator("header").first().boundingBox())!.y).toBeGreaterThanOrEqual(33);
    }
    expect(await horizontalOverflow(page)).toBe(0);
  });
});

test.describe("accessibility", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    for (const path of ["/", "/settings"]) {
      test(`${path} has no accessibility problem axe can find, ${colorScheme}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await expect(heading(page)).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
      });
    }
  }
});
