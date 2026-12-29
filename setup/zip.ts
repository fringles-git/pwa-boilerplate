import { crc32, deflateRawSync } from "node:zlib";

/** Packs files, by their path, in a .zip. Names are in UTF-8, and dates are left out. */
export function zip(files: Record<string, Buffer | string>): Buffer {
  const contents: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const [path, file] of Object.entries(files)) {
    const name = Buffer.from(path);
    const content = Buffer.from(file);
    const packed = deflateRawSync(content);

    // The fields that both headers of a file share.
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0); // version needed to extract: 2.0
    shared.writeUInt16LE(0x0800, 2); // the name is in UTF-8
    shared.writeUInt16LE(8, 4); // deflate
    shared.writeUInt16LE(0x21, 8); // 1980-01-01, the first date there is
    shared.writeUInt32LE(crc32(content), 10);
    shared.writeUInt32LE(packed.length, 14);
    shared.writeUInt32LE(content.length, 18);
    shared.writeUInt16LE(name.length, 22);

    const entry = Buffer.alloc(14);
    entry.writeUInt32LE(offset, 10);

    contents.push(Buffer.from("PK\x03\x04"), shared, name, packed);
    directory.push(Buffer.from("PK\x01\x02\x14\x00"), shared, entry, name);
    offset += 30 + name.length + packed.length;
  }

  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06");
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...contents, index, end]);
}
