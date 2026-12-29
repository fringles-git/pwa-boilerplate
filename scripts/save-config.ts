// Changes app.config.json, and what is made from it: the icons and the name of the package.
import { execFile, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { iconColors } from "../src/lib/palette.ts";
import { ConfigSchema, type Config } from "./app-config.ts";

interface Tools {
  format: (root: string, file: string, code: string) => string;
  render: (root: string, config: Config) => Promise<unknown>;
}

const TOOLS: Tools = {
  format: (root, file, code) =>
    execFileSync(
      process.execPath,
      [join(root, "node_modules/vite-plus/bin/vp"), "fmt", "--stdin-filepath", file],
      { cwd: root, input: code, encoding: "utf8" },
    ),
  render: (root, { hue, icon }) =>
    promisify(execFile)(process.execPath, [
      join(root, "scripts/icons.ts"),
      JSON.stringify({ hue, icon }),
    ]),
};

/**
 * Saves settings, with another drawing for the icon if there is one. All of it, or nothing.
 * Returns whether that restarts the development server.
 */
export async function saveConfig(
  changes: Partial<Config>,
  root: string,
  newIcon?: string,
  { format, render }: Tools = TOOLS,
): Promise<boolean> {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const current = ConfigSchema.parse(JSON.parse(read("app.config.json")));
  const next = ConfigSchema.parse({ ...current, ...changes });
  const pkg = JSON.parse(read("package.json")) as { name: string };

  const files = { "app.config.json": format(root, "app.config.json", JSON.stringify(next)) };
  if (pkg.name !== next.id) {
    const renamed = JSON.stringify({ ...pkg, name: next.id });
    Object.assign(files, { "package.json": format(root, "package.json", renamed) });
  }

  // The starter's icon follows the color. One of your own has other colors, and stays as it is.
  const iconFile = join(root, "public/icon.svg");
  const icon = read("public/icon.svg");
  const colors = iconColors(next.hue);
  const nextIcon =
    newIcon ??
    iconColors(current.hue).reduce(
      (svg, color, index) => svg.replaceAll(color, colors[index]!),
      icon,
    );
  const look = ({ hue, icon }: Config) => JSON.stringify([icon, icon.background ?? hue]);
  if (nextIcon !== icon || look(next) !== look(current)) {
    writeFileSync(iconFile, nextIcon);
    try {
      await render(root, next);
    } catch (cause) {
      writeFileSync(iconFile, icon);
      throw new Error("The icons need Chromium: run `pnpm exec playwright install chromium`", {
        cause,
      });
    }
  }

  // Together and last, since the development server restarts when these files change.
  const changed = Object.entries(files).filter(([file, code]) => read(file) !== code);
  for (const [file, code] of changed) writeFileSync(join(root, file), code);
  return changed.length > 0;
}
