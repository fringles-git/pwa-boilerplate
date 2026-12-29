import type { Page } from "@playwright/test";
import { APP } from "../src/app";
import { expect, heading, horizontalOverflow, test } from "./test";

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
      expect((await button.boundingBox())!.height, await button.innerText()).toBeGreaterThanOrEqual(
        44,
      );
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
