import { accentColor, canvasColors } from "./lib/palette.ts";

/** Color of the app, from 0 to 359 around the color wheel. `pnpm theme` changes it. */
const hue = 164;

/** The app's identity. Also read by vite.config.ts for the manifest and index.html. */
export const APP = {
  /** Prefix for local storage and the database. Changing it on a live app leaves its data behind. */
  id: "pwa-boilerplate",
  name: "PWA Boilerplate",
  shortName: "Boilerplate",
  description: "Installable, offline-first React app.",
  hue,
  /** The color itself, for the manifest. */
  accent: accentColor(hue),
  /** Page background, for the manifest and the browser's bars. */
  colors: canvasColors(hue),
} as const;
