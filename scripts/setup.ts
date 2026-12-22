// Lets the start page change the app's files in development. Never part of a build.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import type { ManifestOptions } from "vite-plugin-pwa";
import type { Plugin } from "vite-plus";
import {
  IdentitySchema,
  ManifestSchema,
  OfflineSchema,
  OPTIONAL_FILES,
  parsePattern,
  type Setup,
} from "./setup-options.ts";
import { isHue, saveTheme } from "./theme.ts";

type Format = (root: string, file: string, code: string) => string;

const formatCode: Format = (root, file, code) =>
  execFileSync(
    process.execPath,
    [join(root, "node_modules/vite-plus/bin/vp"), "fmt", "--stdin-filepath", file],
    { cwd: root, input: code, encoding: "utf8" },
  );

function replace(file: string, code: string, pattern: RegExp, name: string, value: string) {
  if (!pattern.test(code)) throw new Error(`${file}: \`${name}\` not found`);
  // A function, since `$&` in a string would mean something.
  return code.replace(pattern, (_match, before: string) => before + value);
}

/** Changes the value of a `const` at the top level of a file. */
const setConst = (file: string, code: string, name: string, value: string) =>
  replace(file, code, new RegExp(`^(const ${name}\\b[^=]*= )[^]*?(?=;$)`, "m"), name, value);

/** Changes a string of an object, or of a JSON file. */
const setString = (file: string, code: string, key: string, value: string) =>
  replace(
    file,
    code,
    new RegExp(`^( {2}"?${key}"?:\\s+)("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')`, "m"),
    key,
    JSON.stringify(value),
  );

const SAVERS = {
  identity(values: unknown, root: string) {
    const identity = IdentitySchema.parse(values);
    const file = "src/app.ts";
    let app = readFileSync(join(root, file), "utf8");
    for (const key of ["id", "name", "shortName", "description"] as const) {
      app = setString(file, app, key, identity[key]);
    }
    const pkg = readFileSync(join(root, "package.json"), "utf8");
    return { [file]: app, "package.json": setString("package.json", pkg, "name", identity.id) };
  },
  manifest(values: unknown, root: string) {
    const manifest = ManifestSchema.parse(values);
    const file = "vite.config.ts";
    const config = readFileSync(join(root, file), "utf8");
    return { [file]: setConst(file, config, "manifest", JSON.stringify(manifest)) };
  },
  offline(values: unknown, root: string) {
    const { registerType, files, denylist } = OfflineSchema.parse(values);
    const file = "vite.config.ts";
    let config = readFileSync(join(root, file), "utf8");
    config = setConst(file, config, "registerType", JSON.stringify(registerType));
    config = setConst(file, config, "optionalFiles", JSON.stringify(files));
    const patterns = denylist.map((text) => String(parsePattern(text)));
    config = setConst(file, config, "navigateFallbackDenylist", `[${patterns.join(", ")}]`);
    return { [file]: config };
  },
};

/** Saves one step in the project. Changes nothing when a value is not valid. */
export function saveSetup(
  step: string,
  values: unknown,
  root: string,
  format: Format = formatCode,
): void {
  if (!Object.hasOwn(SAVERS, step)) throw new Error(`Unknown step: ${step}`);
  const changes = Object.entries(SAVERS[step as keyof typeof SAVERS](values, root)).map(
    ([file, code]) => [join(root, file), format(root, file, code)] as const,
  );
  // Together and last, since the development server restarts when these files change.
  for (const [path, code] of changes) {
    if (readFileSync(path, "utf8") !== code) writeFileSync(path, code);
  }
}

interface Current {
  app: Setup["identity"];
  manifest: Partial<ManifestOptions>;
  registerType: "prompt" | "autoUpdate";
  optionalFiles: string[];
  navigateFallbackDenylist: RegExp[];
}

/** Gives the start page the current settings, and saves what it sends back. */
export function setup(current: Current): Plugin {
  const { id, name, shortName, description } = current.app;
  const settings: Setup = {
    identity: { id, name, shortName, description },
    // A value typed by hand may not be one the form offers. Saving checks it.
    manifest: current.manifest as Setup["manifest"],
    offline: {
      registerType: current.registerType,
      files: OPTIONAL_FILES.filter((file) => current.optionalFiles.includes(file)),
      denylist: current.navigateFallbackDenylist.map(String),
    },
  };
  return {
    name: "setup",
    apply: "serve",
    config: () => ({ define: { __SETUP__: JSON.stringify(settings) } }),
    configureServer({ config: { root }, middlewares }) {
      middlewares.use("/__setup", (request, response, next) => {
        // Other sites open in the browser can reach this server too.
        if (request.method !== "POST" || request.headers["sec-fetch-site"] !== "same-origin") {
          next();
          return;
        }
        const save = async () => {
          const { step, values } = (await new Response(
            Readable.toWeb(request) as BodyInit,
          ).json()) as { step: string; values: unknown };
          if (step !== "theme") return saveSetup(step, values, root);
          if (!isHue(values)) throw new Error("The hue must be from 0 to 359.");
          await saveTheme(values, root);
        };
        save().then(
          () => response.end(),
          (error: Error) => {
            response.statusCode = 500;
            response.end(error.message);
          },
        );
      });
    },
  };
}
