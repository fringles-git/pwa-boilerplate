import { inflateRawSync } from "node:zlib";
import { expect, test } from "vite-plus/test";
import { zip } from "./zip.ts";

/** Reads an archive from its index, as programs that unpack do. */
function unzip(archive: Buffer): Record<string, string> {
  const end = archive.length - 22;
  let at = archive.readUInt32LE(end + 16);
  const files: Record<string, string> = {};
  for (let left = archive.readUInt16LE(end + 10); left > 0; left--) {
    const packedSize = archive.readUInt32LE(at + 20);
    const nameSize = archive.readUInt16LE(at + 28);
    const file = archive.readUInt32LE(at + 42);
    const start = file + 30 + nameSize;
    const packed = archive.subarray(start, start + packedSize);
    files[archive.toString("utf8", at + 46, at + 46 + nameSize)] =
      inflateRawSync(packed).toString();
    at += 46 + nameSize;
  }
  return files;
}

test("files come out of the archive as they went in", () => {
  const files = { "dist/index.html": "<h1>été</h1>".repeat(50), "dist/é.txt": "", "a.txt": "a" };
  expect(unzip(zip(files))).toEqual(files);
});
