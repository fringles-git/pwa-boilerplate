// Gives the app its color: `pnpm theme` picks one at random, `pnpm theme 250` takes a hue from 0 to
// 359. The start page does the same in development.
import { join } from "node:path";
import config from "../app.config.json" with { type: "json" };
import { randomHue } from "../src/lib/palette.ts";
import { NameSchema } from "./app-config.ts";
import { saveConfig } from "./save-config.ts";

const argument = process.argv[2];
const hue = argument === undefined ? randomHue(config.hue) : Number(argument);
if (!NameSchema.shape.hue.safeParse(hue).success) {
  console.error("Usage: pnpm theme [hue from 0 to 359]");
  process.exit(1);
}
await saveConfig({ hue }, join(import.meta.dirname, ".."));
console.log(`Saved hue ${hue} in app.config.json, and recolored the icons.`);
