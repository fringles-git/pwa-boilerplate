// What the start page can set up in development. Shared by its forms and by scripts/setup.ts.
import { z } from "zod";

/** A name as an id: "Café Notes" becomes "cafe-notes". */
export const slugify = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The first words of a name that fit under an icon. */
export function shorten(name: string): string {
  const [first = "", ...words] = name.trim().split(/\s+/);
  let short = first;
  for (const word of words) {
    if (`${short} ${word}`.length > 12) break;
    short += ` ${word}`;
  }
  return short;
}

export const IdentitySchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  shortName: z.string().trim().min(1, "Enter a short name."),
  id: z
    .string()
    .trim()
    .max(100, "Use 100 characters at most.")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens."),
  description: z.string().trim(),
});
export type Identity = z.infer<typeof IdentitySchema>;

export const DISPLAYS = ["standalone", "minimal-ui", "fullscreen", "browser"] as const;
export const ORIENTATIONS = ["any", "portrait", "landscape"] as const;

const path = z
  .string()
  .trim()
  .refine(
    (value) => value.startsWith("/") && new URL(value, "http://app.test").host === "app.test",
    "Enter a path of the app, starting with /.",
  );

export const ManifestSchema = z
  .object({
    display: z.enum(DISPLAYS),
    /** "any" leaves it out of the manifest, so the app follows the device. */
    orientation: z.enum(ORIENTATIONS),
    start_url: path,
    scope: path,
    categories: z.array(z.string().trim().min(1)),
  })
  .refine(({ start_url, scope }) => start_url.startsWith(scope), {
    path: ["start_url"],
    message: "The start page must be inside the scope.",
  });
export type ManifestOptions = z.infer<typeof ManifestSchema>;

export const REGISTER_TYPES = ["prompt", "autoUpdate"] as const;
/** Extensions to choose from. The app does not open offline without the others. */
export const OPTIONAL_FILES = ["png", "jpg", "webp", "avif", "woff2"] as const;

/** `/^\/api\//` as a RegExp. Null when it is not one, or has flags that make it remember. */
export function parsePattern(text: string): RegExp | null {
  const [, source, flags] = /^\/(.+)\/([iu]*)$/.exec(text.trim()) ?? [];
  if (source === undefined) return null;
  try {
    return new RegExp(source, flags);
  } catch {
    return null;
  }
}

export const OfflineSchema = z.object({
  registerType: z.enum(REGISTER_TYPES),
  files: z.array(z.enum(OPTIONAL_FILES)),
  denylist: z.array(
    z.string().superRefine((text, context) => {
      const pattern = parsePattern(text);
      if (!pattern) {
        context.addIssue(`${text} is not a pattern. Write it like /^\\/api\\//.`);
      } else if (pattern.test("/")) {
        context.addIssue(`${text} matches the home page, which would not open offline.`);
      }
    }),
  ),
});
export type OfflineOptions = z.infer<typeof OfflineSchema>;

/** The current settings, given to the page by scripts/setup.ts. */
export interface Setup {
  identity: Identity;
  manifest: ManifestOptions;
  offline: OfflineOptions;
}
