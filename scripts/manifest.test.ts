import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { screenshots } from "./manifest";

let folder = "";
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "manifest-"));
});
afterEach(() => rm(folder, { recursive: true }));

it("lists no screenshots until there are some", () => {
  expect(screenshots(folder)).toEqual([]);
});

it("reads the size of each picture, and leaves other files out", async () => {
  await mkdir(join(folder, "screenshots"));
  await copyFile("public/icon-192.png", join(folder, "screenshots/a.png"));
  await writeFile(join(folder, "screenshots/notes.txt"), "");
  expect(screenshots(folder)).toEqual([
    { src: "/screenshots/a.png", sizes: "192x192", type: "image/png", form_factor: "narrow" },
  ]);
});
