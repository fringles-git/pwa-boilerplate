import config from "../app.config.json" with { type: "json" };
import { accentColor, canvasColors } from "./lib/palette.ts";

const { id, name, shortName, description, lang, hue, window } = config;

/** The app's identity, from app.config.json. Also read by vite.config.ts. */
export const APP = {
  /** Prefix for local storage and the database. Changing it on a live app leaves its data behind. */
  id,
  name,
  shortName,
  description,
  lang,
  hue,
  /** How the installed app opens. */
  display: window.display,
  /** The page it opens on. */
  startUrl: window.startUrl,
  /** The color itself, for the manifest. */
  accent: accentColor(hue),
  /** Page background, for the manifest and the browser's bars. */
  colors: canvasColors(hue),
} as const;
