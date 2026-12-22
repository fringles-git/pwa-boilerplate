import { expect, test } from "./test";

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
