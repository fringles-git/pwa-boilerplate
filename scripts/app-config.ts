// What app.config.json may hold. Checked when the app is built and when the start page saves.
import { z } from "zod";

const text = (message: string) => z.string().trim().min(1, message);

const path = z
  .string()
  .trim()
  .refine(
    (value) => value.startsWith("/") && new URL(value, "http://app.test").host === "app.test",
    "Enter a path of the app, starting with /.",
  );

export const NameSchema = z.object({
  name: text("Enter a name."),
  shortName: text("Enter a short name."),
  /** Prefix for local storage and the database. Changing it on a live app leaves its data behind. */
  id: z
    .string()
    .trim()
    .max(100, "Use 100 characters at most.")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens."),
  description: z.string().trim(),
  /** Language of the app's text, as in `fr` or `pt-BR`. Its direction follows. */
  lang: z
    .string()
    .trim()
    .refine((value) => {
      try {
        return Intl.getCanonicalLocales(value).length === 1;
      } catch {
        return false;
      }
    }, "Enter a language code, such as en or pt-BR."),
  /** From 0 to 359 around the color wheel. Every color of the app comes from it. */
  hue: z.number().int().min(0).max(359),
});

export const IconSchema = z.object({
  /** Space around the drawing where the platform crops the icon, in percent of its size. */
  padding: z.number().int().min(0).max(25),
  /** Behind the drawing on those icons. Null for the app's color. */
  background: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, "Enter a color like #006f48.")
    .nullable(),
});

export const DISPLAYS = ["standalone", "minimal-ui", "fullscreen", "browser"] as const;
export const ORIENTATIONS = ["any", "portrait", "landscape"] as const;

export const WindowSchema = z
  .object({
    display: z.enum(DISPLAYS),
    orientation: z.enum(ORIENTATIONS),
    startUrl: path,
    scope: path,
    categories: z.array(z.string().trim().min(1)),
    /** Links to the installed app open in the window it already has. */
    reuseWindow: z.boolean(),
    /** On computers, the app draws the top of its window. Only with a window of its own. */
    ownTitleBar: z.boolean(),
    /** Pages in the menu of the app's icon. */
    shortcuts: z.array(z.object({ name: text("Enter a name."), url: path })),
  })
  .refine(({ startUrl, scope }) => startUrl.startsWith(scope), {
    path: ["startUrl"],
    message: "The start page must be inside the scope.",
  })
  .refine(({ shortcuts, scope }) => shortcuts.every(({ url }) => url.startsWith(scope)), {
    path: ["shortcuts"],
    message: "Shortcuts must be inside the scope.",
  });

export const UpdatesSchema = z.object({
  registerType: z.enum(["prompt", "autoUpdate"]),
  /** Extensions available offline, besides the scripts, styles, pages and SVG, which always are. */
  files: z.array(z.string().regex(/^[a-z0-9]+$/)),
  /** Addresses starting like this go to the server instead of opening the app. */
  serverPaths: z.array(
    path.refine((value) => value !== "/", "/ is the whole app, which would not open offline."),
  ),
  /** Files of other sites that the app may show, by how their address starts, kept for offline. */
  remote: z.array(
    z.object({
      url: z
        .url({ protocol: /^https?$/ })
        // Without it, https://site.example would also match https://site.example.evil.test.
        .refine((url) => url.split("/").length > 3, "Add / after the site."),
      /** `refresh`: shows the kept one at once, then updates it. `network`: only when offline. */
      strategy: z.enum(["refresh", "network"]),
    }),
  ),
});

export const HOSTS = ["node", "netlify", "cloudflare", "azure", "github"] as const;

export const SiteSchema = z.object({
  /** Folder of the domain that the app is in. The other addresses of this file start from it. */
  base: path.refine((value) => value.endsWith("/"), "End it with /."),
  /** Where it goes online. The build adds the settings of the static ones. */
  host: z.enum(HOSTS),
});

export const ConfigSchema = NameSchema.extend({
  icon: IconSchema,
  window: WindowSchema,
  updates: UpdatesSchema,
  site: SiteSchema,
  /** Other fields of the manifest, as they are. They replace those the app sets. */
  manifest: z.record(z.string(), z.unknown()),
});
export type Config = z.infer<typeof ConfigSchema>;

/** Matches the addresses that start with a path. */
export const startsWith = (path: string): RegExp =>
  new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
