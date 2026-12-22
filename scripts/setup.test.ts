import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { saveSetup } from "./setup";
import { ManifestSchema, OfflineSchema, shorten, slugify } from "./setup-options";

const FILES = ["src/app.ts", "package.json", "vite.config.ts"];
let root = "";
const read = (file: string) => readFile(join(root, file), "utf8");
const readAll = () => Promise.all(FILES.map(read));
/** Without the formatter, which the temporary folder does not have. */
const save = (step: string, values: unknown) =>
  saveSetup(step, values, root, (_, _file, code) => code);

const identity = { name: "Café Notes", shortName: "Café", id: "cafe-notes", description: "Notes." };
const manifest = {
  display: "minimal-ui",
  orientation: "portrait",
  start_url: "/app/home",
  scope: "/app/",
  categories: ["health"],
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "setup-"));
  await mkdir(join(root, "src"));
  for (const file of FILES) await cp(file, join(root, file));
});
afterEach(() => rm(root, { recursive: true }));

it("saves the identity in src/app.ts and the id in package.json", async () => {
  save("identity", identity);
  const app = await read("src/app.ts");
  expect(app).toContain('  id: "cafe-notes",');
  expect(app).toContain('  name: "Café Notes",');
  expect(app).toContain('  shortName: "Café",');
  expect(JSON.parse(await read("package.json")).name).toBe("cafe-notes");
});

it("keeps quotes, backslashes and dollar signs as typed, however often it saves", async () => {
  for (const name of ['Say "hi" $& $1', "C:\\new \\", "It's `${this}`", "Plain"]) {
    save("identity", { ...identity, name });
    expect(await read("src/app.ts")).toContain(`  name: ${JSON.stringify(name)},`);
  }
});

it("reads files with Windows line endings and single quotes", async () => {
  const app = (await read("src/app.ts")).replace(/^( {2}name: ).*$/m, "$1'Say \"hi\"',");
  await writeFile(join(root, "src/app.ts"), app.replace(/\r?\n/g, "\r\n"));
  const config = await read("vite.config.ts");
  await writeFile(join(root, "vite.config.ts"), config.replace(/\r?\n/g, "\r\n"));
  save("identity", identity);
  save("manifest", manifest);
  expect(await read("src/app.ts")).toContain('  name: "Café Notes",\r\n');
  expect(await read("vite.config.ts")).toContain(`= ${JSON.stringify(manifest)};\r\n`);
});

it("saves the manifest and the offline settings, and nothing else in vite.config.ts", async () => {
  const before = await read("vite.config.ts");
  save("manifest", manifest);
  save("offline", {
    registerType: "autoUpdate",
    files: ["png"],
    denylist: ["/^\\/api\\//", "/^/auth/i"],
  });
  const after = await read("vite.config.ts");
  expect(after).toContain(
    `const manifest: Partial<ManifestOptions> = ${JSON.stringify(manifest)};`,
  );
  expect(after).toContain('"autoUpdate" = "autoUpdate";');
  expect(after).toContain('string[] = ["png"];');
  expect(after).toContain("RegExp[] = [/^\\/api\\//, /^\\/auth/i];");
  const rest = "export default defineConfig";
  expect(after.slice(after.indexOf(rest))).toBe(before.slice(before.indexOf(rest)));
});

it("changes nothing when a value is not valid or a setting is not found", async () => {
  const before = await readAll();
  expect(() => save("identity", { ...identity, id: "Not a slug" })).toThrow();
  expect(() => save("manifest", { ...manifest, display: "window" })).toThrow();
  expect(() => save("toString", {})).toThrow("Unknown step");
  expect(await readAll()).toEqual(before);

  await writeFile(join(root, "package.json"), "{}");
  expect(() => save("identity", identity)).toThrow("package.json: `name` not found");
  expect(await read("src/app.ts")).toBe(before[0]);
});

it("accepts only paths of the app, with the start page in the scope", () => {
  const valid = (changes: object) => ManifestSchema.safeParse({ ...manifest, ...changes }).success;
  expect(valid({})).toBe(true);
  expect(valid({ scope: "/", start_url: "/?from=home" })).toBe(true);
  for (const start_url of ["", "app", "//evil.test", "/\\evil.test", "https://evil.test/", "/"]) {
    expect(valid({ start_url }), start_url).toBe(false);
  }
});

it("refuses patterns that are broken, keep a state or cover the home page", () => {
  const valid = (pattern: string) =>
    OfflineSchema.safeParse({ registerType: "prompt", files: [], denylist: [pattern] }).success;
  expect(valid("/^\\/api\\//")).toBe(true);
  for (const pattern of ["/api", "/(/", "/^\\/api/g", "/^\\//", "/.*/"]) {
    expect(valid(pattern), pattern).toBe(false);
  }
});

it("derives an id and a short name", () => {
  expect(slugify("  Café & Notes!  ")).toBe("cafe-notes");
  expect(slugify("日本")).toBe("");
  expect(shorten("My Garden Planner")).toBe("My Garden");
  expect(shorten("Extraordinarily long")).toBe("Extraordinarily");
});
