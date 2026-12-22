import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { APP } from "../src/app";
import { iconColors } from "../src/lib/palette";
import { saveTheme } from "./theme";

let root = "";
const read = (file: string) => readFile(join(root, file), "utf8");
const other = (APP.hue + 100) % 360;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "theme-"));
  await mkdir(join(root, "src"));
  await mkdir(join(root, "public"));
  await cp("src/app.ts", join(root, "src/app.ts"));
  const paths = iconColors(APP.hue).map((color) => `<path fill="${color}"/>`);
  await writeFile(join(root, "public/icon.svg"), `<svg>${paths.join("")}</svg>`);
});
afterEach(() => rm(root, { recursive: true }));

it("saves the hue and recolors the icon", async () => {
  const render = vi.fn(async () => {});
  await saveTheme(other, root, render);
  expect(await read("src/app.ts")).toContain(`const hue = ${other};`);
  for (const color of iconColors(other)) expect(await read("public/icon.svg")).toContain(color);
  expect(render).toHaveBeenCalledOnce();
});

it("leaves an icon of your own alone", async () => {
  const own = '<svg><path fill="#123456"/></svg>';
  await writeFile(join(root, "public/icon.svg"), own);
  const render = vi.fn(async () => {});
  await saveTheme(other, root, render);
  expect(await read("public/icon.svg")).toBe(own);
  expect(render).not.toHaveBeenCalled();
});

it("changes nothing when the icons cannot be rendered", async () => {
  const before = [await read("src/app.ts"), await read("public/icon.svg")];
  const render = () => Promise.reject(new Error("No browser"));
  await expect(saveTheme(other, root, render)).rejects.toThrow("playwright install");
  expect([await read("src/app.ts"), await read("public/icon.svg")]).toEqual(before);
});
