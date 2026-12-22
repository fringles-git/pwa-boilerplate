/** The app's identity. Also read by vite.config.ts for the manifest and index.html. */
export const APP = {
  /** Prefix for local storage and the database. Changing it on a live app leaves its data behind. */
  id: "pwa-boilerplate",
  name: "PWA Boilerplate",
  shortName: "Boilerplate",
  description: "Installable, offline-first React app.",
  /** Page background, for the browser's bars. The same as `--color-canvas` in src/styles.css. */
  colors: { light: "#f6f8f7", dark: "#0f1412" },
} as const;
