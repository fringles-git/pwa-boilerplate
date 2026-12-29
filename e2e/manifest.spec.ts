import { APP } from "../src/app";
import { expect, heading, test } from "./test";

test("the manifest has what stores ask of every app", async ({ request }) => {
  // What pwabuilder.com requires or recommends, but screenshots, which need a finished app, and the
  // orientation, left out on purpose when it is "any".
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  const fields = ["id", "name", "short_name", "description", "lang", "start_url", "scope"];
  for (const field of [...fields, "display", "theme_color", "background_color"]) {
    expect(manifest[field], field).toEqual(expect.stringMatching(/./));
  }
});

test("the description is there for readers that run no script", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain(`<meta name="description" content="${APP.description}"`);
});

test("shortcuts open pages of the app", async ({ page }) => {
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  for (const { url } of manifest.shortcuts ?? []) {
    await page.goto(url);
    await expect(heading(page)).not.toHaveText("Page not found");
  }
});

test("every PNG icon exists at its declared size", async ({ page }) => {
  await page.goto("/");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  const icons: { src: string; sizes: string; type: string }[] = manifest.icons.filter(
    (icon: { type: string }) => icon.type === "image/png",
  );
  expect(icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);

  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const { src, sizes } of [...icons, { src: appleIcon ?? "", sizes: "180x180" }]) {
    const size = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size, src).toBe(sizes);
  }
});
