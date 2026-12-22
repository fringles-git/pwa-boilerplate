// Renders the PNG icons from public/icon.svg with Playwright's Chromium: `pnpm icons`.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import config from "../app.config.json" with { type: "json" };
import { accentColor } from "../src/lib/palette.ts";
import type { Config } from "./app-config.ts";

const publicDir = new URL("../public/", import.meta.url);
const svg = await readFile(new URL("icon.svg", publicDir));

// scripts/save-config.ts passes the settings it is about to save.
const { hue, icon }: Pick<Config, "hue" | "icon"> = {
  ...config,
  ...JSON.parse(process.argv[2] ?? "{}"),
};
// Platforms that crop icons to their own shape need a background that fills the square.
const cropped = { padding: icon.padding, background: icon.background ?? accentColor(hue) };
const plain = { padding: 0, background: "transparent" };

const icons = [
  { file: "icon-192.png", size: 192, ...plain },
  { file: "icon-512.png", size: 512, ...plain },
  { file: "icon-maskable-512.png", size: 512, ...cropped },
  { file: "apple-touch-icon.png", size: 180, ...cropped },
];

const browser = await chromium.launch();
try {
  for (const { file, size, padding, background } of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>body{margin:0;background:${background}}img{display:block;box-sizing:border-box;width:100vw;height:100vh;padding:${padding}vw;object-fit:contain}</style>
      <img src="data:image/svg+xml;base64,${svg.toString("base64")}">`,
    );
    await page.locator("img").evaluate((image: HTMLImageElement) => image.decode());
    await page.screenshot({ path: fileURLToPath(new URL(file, publicDir)), omitBackground: true });
    await page.close();
  }
} finally {
  await browser.close();
}
