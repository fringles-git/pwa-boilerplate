import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { EXTENSION, workerExtension } from "./worker.ts";

test("a change to the extension changes the service worker", async () => {
  const folder = await mkdtemp(join(tmpdir(), "worker-"));
  expect(workerExtension(folder)).toEqual([]);
  await writeFile(join(folder, EXTENSION), "1");
  const [before] = workerExtension(folder);
  await writeFile(join(folder, EXTENSION), "2");
  const [after] = workerExtension(folder);
  expect(before).toMatch(/^worker-extension\.js\?v=\w{8}$/);
  expect(after).not.toBe(before);
});
