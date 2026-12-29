import { expect, heading, horizontalOverflow, readyOffline, test } from "./test";
import { RECORDS_PORT } from "./ports";

// The app with other settings: see serveBase() in e2e/serve.ts.

test("it works from a folder of its domain, offline too", async ({ page, context }) => {
  await page.goto("./");
  await expect(heading(page)).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);
  await expect(heading(page)).toHaveText("Settings");

  await readyOffline(page);
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page)).toHaveText("Settings");
});

test("the manifest stays inside the folder", async ({ request }) => {
  const manifest = await (await request.get("manifest.webmanifest")).json();
  const { start_url, scope, icons, shortcuts } = manifest;
  for (const url of [start_url, scope, shortcuts[0].url]) expect(url).toMatch(/^\/app\//);
  for (const { src } of icons) {
    const response = await request.get(src);
    expect(response.headers()["content-type"], src).toMatch(/^image\//);
  }
});

test("addresses outside the folder are not the app", async ({ request }) => {
  expect((await request.get("/settings")).status()).toBe(404);
  expect((await request.get("/app", { maxRedirects: 0 })).headers().location).toBe("/app/");
});

test("a language read from right to left turns the page around", async ({ page, request }) => {
  const manifest = await (await request.get("manifest.webmanifest")).json();
  expect([manifest.lang, manifest.dir]).toEqual(["ar", "rtl"]);
  await page.goto("settings");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(heading(page)).toBeVisible();
  const [menu, main] = await Promise.all([
    page.locator("header").first().boundingBox(),
    page.locator("main").boundingBox(),
  ]);
  expect(menu!.x).toBeGreaterThan(main!.x);
  expect(await horizontalOverflow(page)).toBe(0);
});

test("an allowed file of another site shows, offline too, and others do not", async ({
  page,
  context,
  problems,
}) => {
  const width = (url: string) =>
    page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode().catch(() => {});
      return image.naturalWidth;
    }, url);
  const remote = `http://localhost:${RECORDS_PORT}/icon-192.png`;
  await page.goto("./");
  await readyOffline(page);
  expect(await width(remote)).toBe(192);
  await context.setOffline(true);
  await expect.poll(() => width(`${remote}#again`)).toBe(192);
  await context.setOffline(false);

  expect(await width("http://127.0.0.1:4173/icon-192.png")).toBe(0);
  expect(problems.some((problem) => problem.includes("img-src"))).toBe(true);
  problems.length = 0;
});

test("the service worker runs the project's own events", async ({ page }) => {
  await page.goto("./");
  await readyOffline(page);
  const answer = await page.evaluate(
    () =>
      new Promise((resolve) => {
        navigator.serviceWorker.addEventListener("message", ({ data }) => resolve(data));
        navigator.serviceWorker.startMessages();
        navigator.serviceWorker.controller!.postMessage("ping");
      }),
  );
  expect(answer).toBe("pong");
});
