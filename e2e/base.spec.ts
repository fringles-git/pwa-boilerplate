import { expect, heading, readyOffline, test } from "./test";

// The app in /app/, instead of at the root of its domain.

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
