// Renders the PNG icons from public/icon.svg with Playwright's Chromium: `pnpm icons`.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const publicDir = new URL("../public/", import.meta.url);
const svg = await readFile(new URL("icon.svg", publicDir), "utf8");

// Platforms that crop icons to their own shape need a background that fills the square.
const fullBleed = svg.replace(/ rx="\d+"/, "");
if (fullBleed === svg) throw new Error("icon.svg: rounded background not found");

const icons = [
  { file: "icon-192.png", size: 192, source: svg },
  { file: "icon-512.png", size: 512, source: svg },
  { file: "icon-maskable-512.png", size: 512, source: fullBleed },
  { file: "apple-touch-icon.png", size: 180, source: fullBleed },
];

const browser = await chromium.launch();
try {
  for (const { file, size, source } of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${source}`);
    await page.screenshot({ path: fileURLToPath(new URL(file, publicDir)), omitBackground: true });
    await page.close();
  }
} finally {
  await browser.close();
}
