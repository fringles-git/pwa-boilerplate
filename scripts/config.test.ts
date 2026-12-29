import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { iconColors } from "../src/lib/palette";
import {
  ConfigSchema,
  startsWith,
  UpdatesSchema,
  WindowSchema,
  type Config,
  NameSchema,
} from "./app-config";
import { saveConfig } from "./save-config";

const FILES = ["app.config.json", "package.json", "public/icon.svg"];
const OWN_ICON = '<svg viewBox="0 0 1 1"><path fill="#123456"/></svg>';
const render = vi.fn(async () => {});

let root = "";
let config: Config;
const read = (file: string) => readFile(join(root, file), "utf8");
const readAll = () => Promise.all(FILES.map(read));
const readConfig = async () => ConfigSchema.parse(JSON.parse(await read("app.config.json")));
/** Without the formatter, which the temporary folder does not have. */
const save = (changes: Partial<Config>, icon?: string, renderIcons = render) =>
  saveConfig(changes, root, icon, { format: (_root, _file, code) => code, render: renderIcons });

beforeEach(async () => {
  render.mockClear();
  root = await mkdtemp(join(tmpdir(), "config-"));
  await mkdir(join(root, "public"));
  await cp("app.config.json", join(root, "app.config.json"));
  await cp("package.json", join(root, "package.json"));
  config = await readConfig();
  const paths = iconColors(config.hue).map((color) => `<path fill="${color}"/>`);
  await writeFile(join(root, "public/icon.svg"), `<svg>${paths.join("")}</svg>`);
});
afterEach(() => rm(root, { recursive: true }));

it("saves what changed, and names the package after the id", async () => {
  const name = 'Say "hi" $& C:\\new';
  await save({ name, id: "say-hi" });
  expect(await readConfig()).toEqual({ ...config, name, id: "say-hi" });
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  expect(JSON.parse(await read("package.json"))).toEqual({ ...pkg, name: "say-hi" });
  expect(render).not.toHaveBeenCalled();
});

it("recolors the starter's icon with the app", async () => {
  const hue = (config.hue + 100) % 360;
  await save({ hue });
  for (const color of iconColors(hue)) expect(await read("public/icon.svg")).toContain(color);
  expect(render).toHaveBeenCalledOnce();
});

it("leaves the drawing of another icon alone", async () => {
  await save({}, OWN_ICON);
  await save({ hue: (config.hue + 100) % 360 });
  expect(await read("public/icon.svg")).toBe(OWN_ICON);
});

it("renders the icons again when their padding or background changes", async () => {
  await save({ icon: { padding: 12, background: null } });
  await save({ icon: { padding: 12, background: "#ffffff" } });
  await save({ icon: { padding: 12, background: "#ffffff" } });
  expect(render).toHaveBeenCalledTimes(2);
});

it("changes nothing when a value is not valid or the icons cannot be rendered", async () => {
  const before = await readAll();
  await expect(save({ id: "Not a slug" }, OWN_ICON)).rejects.toThrow();
  const fail = vi.fn(() => Promise.reject(new Error("No browser")));
  await expect(save({ name: "Other" }, OWN_ICON, fail)).rejects.toThrow("playwright install");
  expect(await readAll()).toEqual(before);
});

it("accepts only paths of the app, with the start page and shortcuts in the scope", () => {
  const inScope = { scope: "/app/", startUrl: "/app/home", shortcuts: [] };
  const valid = (changes: object) =>
    WindowSchema.safeParse({ ...config.window, ...inScope, ...changes }).success;
  expect(valid({})).toBe(true);
  expect(valid({ scope: "/", startUrl: "/?from=home" })).toBe(true);
  for (const startUrl of ["", "app", "//evil.test", "/\\evil.test", "https://evil.test/", "/"]) {
    expect(valid({ startUrl }), startUrl).toBe(false);
  }
  expect(valid({ shortcuts: [{ name: "New", url: "/app/new" }] })).toBe(true);
  expect(valid({ shortcuts: [{ name: "New", url: "/new" }] })).toBe(false);
  expect(valid({ shortcuts: [{ name: "", url: "/app/new" }] })).toBe(false);
});

it("leaves chosen addresses to the server, but never the whole app", () => {
  const valid = (path: string) =>
    UpdatesSchema.safeParse({ ...config.updates, serverPaths: [path] }).success;
  expect(valid("/auth/callback")).toBe(true);
  expect(valid("/")).toBe(false);
  expect(valid("auth")).toBe(false);
  expect(startsWith("/a.b/").test("/a.b/c?d")).toBe(true);
  expect(startsWith("/a.b/").test("/axb/c")).toBe(false);
  expect(startsWith("/api/").test("/en/api/")).toBe(false);
});

it("keeps files of other sites by a complete start of their address", () => {
  const valid = (url: string) =>
    UpdatesSchema.safeParse({ ...config.updates, remote: [{ url, strategy: "refresh" }] }).success;
  expect(valid("https://images.test/")).toBe(true);
  expect(valid("https://images.test/avatars/a")).toBe(true);
  for (const url of ["https://images.test", "/images/", "javascript:alert(1)"]) {
    expect(valid(url), url).toBe(false);
  }
});

it("accepts language codes", () => {
  const valid = (lang: string) => NameSchema.shape.lang.safeParse(lang).success;
  expect([valid("en"), valid("pt-BR"), valid("french!"), valid("")]).toEqual([
    true,
    true,
    false,
    false,
  ]);
});
