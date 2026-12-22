import { create } from "zustand";
import { persist } from "zustand/middleware";
import { z } from "zod";
import { APP } from "../app";

// Preferences of this device only. The app's data lives in Dexie (src/db.ts).

export const ThemeSchema = z.enum(["system", "light", "dark"]);
export type Theme = z.infer<typeof ThemeSchema>;

const UiPrefsSchema = z.object({
  theme: ThemeSchema.catch("system"),
  /** The user closed the invitation to install the app. The settings still offer it. */
  installDismissed: z.boolean().catch(false),
});
type UiPrefs = z.infer<typeof UiPrefsSchema>;

interface UiState extends UiPrefs {
  setTheme: (theme: Theme) => void;
  dismissInstall: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "system",
      installDismissed: false,
      setTheme: (theme) => set({ theme }),
      dismissInstall: () => set({ installDismissed: true }),
    }),
    {
      // The script in vite.config.ts that applies the theme before the first paint reads it too.
      name: `${APP.id}-ui`,
      version: 1,
      partialize: ({ theme, installDismissed }): UiPrefs => ({ theme, installDismissed }),
      // Validate on rehydrate: a tampered value falls back to the default.
      merge: (persisted, current) => {
        const parsed = UiPrefsSchema.safeParse(persisted);
        return parsed.success ? { ...current, ...parsed.data } : current;
      },
    },
  ),
);

/** Applies a theme chosen in another tab. */
export function followThemeChange(): void {
  window.addEventListener("storage", (event) => {
    if (event.key === useUiStore.persist.getOptions().name) void useUiStore.persist.rehydrate();
  });
}

export function applyTheme(theme: Theme): void {
  // src/styles.css maps data-theme to color-scheme, which every color follows.
  document.documentElement.dataset.theme = theme;

  // The page has one theme-color per scheme; a forced theme applies its color to both.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = theme === "system" ? meta.dataset.scheme : theme;
    meta.content = scheme === "light" ? APP.colors.light : APP.colors.dark;
  }
}
