// Gives the app its color: `pnpm theme` picks one at random, `pnpm theme 250` takes a hue from 0 to
// 359. The start page does the same in development.
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { iconColors, randomHue } from "../src/lib/palette.ts";

const HUE = /\bconst hue = (\d+)/;

const renderIcons = async (root: string) => {
  await promisify(execFile)(process.execPath, [join(root, "scripts/icons.mjs")]);
};

/** Saves the hue in src/app.ts, which the manifest and the styles read, and recolors the icons. */
export async function saveTheme(hue: number, root: string, render = renderIcons): Promise<void> {
  const appFile = join(root, "src/app.ts");
  const iconFile = join(root, "public/icon.svg");
  const app = await readFile(appFile, "utf8");
  const current = HUE.exec(app)?.[1];
  if (current === undefined) throw new Error("src/app.ts: `const hue` not found");

  // An icon of your own has other colors, and stays as it is.
  const icon = await readFile(iconFile, "utf8");
  const colors = iconColors(hue);
  const recolored = iconColors(Number(current)).reduce(
    (svg, color, index) => svg.replaceAll(color, colors[index]!),
    icon,
  );
  if (recolored !== icon) {
    await writeFile(iconFile, recolored);
    try {
      await render(root);
    } catch (cause) {
      await writeFile(iconFile, icon);
      throw new Error("The icons need Chromium: run `pnpm exec playwright install chromium`", {
        cause,
      });
    }
  }
  // Last, since the development server restarts when this file changes.
  await writeFile(appFile, app.replace(HUE, `const hue = ${hue}`));
}

export const isHue = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 360;

if (import.meta.main) {
  const { APP } = await import("../src/app.ts");
  const argument = process.argv[2];
  const hue = argument === undefined ? randomHue(APP.hue) : Number(argument);
  if (!isHue(hue)) {
    console.error("Usage: pnpm theme [hue from 0 to 359]");
    process.exit(1);
  }
  await saveTheme(hue, join(import.meta.dirname, ".."));
  console.log(`Saved hue ${hue} in src/app.ts, and recolored the icons.`);
}
