// Takes the pictures of the browser's install dialog from the build, with Playwright's Chromium:
// `pnpm build && pnpm screenshots`. Shows the home page, and those you name: `pnpm screenshots settings`.
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const PORT = "4175";
const SIZES = {
  wide: { viewport: { width: 1280, height: 800 } },
  narrow: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
};

// Without a leading slash, which Git Bash on Windows would turn into a folder.
const paths = ["", ...process.argv.slice(2)];

const root = new URL("../", import.meta.url);
const folder = new URL("public/screenshots/", root);
await mkdir(folder, { recursive: true });

const server = spawn(process.execPath, ["server/index.ts"], {
  cwd: fileURLToPath(root),
  env: { ...process.env, PORT },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  // It prints its address once it answers, or stops if there is no build.
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", () => reject(new Error("The server did not start.")));
  });
  const browser = await chromium.launch();
  try {
    for (const [size, options] of Object.entries(SIZES)) {
      const page = await browser.newPage(options);
      for (const [index, path] of paths.entries()) {
        await page.goto(`http://localhost:${PORT}/${path}`, { waitUntil: "networkidle" });
        const file = new URL(`${size}-${index + 1}.png`, folder);
        await page.screenshot({ path: fileURLToPath(file), animations: "disabled" });
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
