import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * The pictures in `public/screenshots/`, for the browser's install dialog and the stores. Any PNG
 * there counts: one from `pnpm screenshots`, or your own.
 */
export function screenshots(publicDir: string) {
  const folder = join(publicDir, "screenshots");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith(".png"))
    .toSorted()
    .map((file) => {
      // A PNG starts with its size, at a fixed place.
      const image = readFileSync(join(folder, file));
      const width = image.readUInt32BE(16);
      const height = image.readUInt32BE(20);
      return {
        src: `/screenshots/${file}`,
        sizes: `${width}x${height}`,
        type: "image/png",
        form_factor: width > height ? ("wide" as const) : ("narrow" as const),
      };
    });
}
