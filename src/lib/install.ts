import { APP } from "../app";
import { externalValue } from "./external-value";

// Chromium browsers fire `beforeinstallprompt` and let the page open the install dialog. Safari on
// iOS has no such event: the user installs from the Share menu, so the app can only explain how.

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * `prompt`: `install()` opens the browser's dialog. `ios`: show the steps for the Share menu.
 * `installed`: this is the installed app. `none`: the browser offers nothing.
 */
export type InstallState = "none" | "prompt" | "ios" | "installed";

export const installState = externalValue<InstallState>("none");
let promptEvent: BeforeInstallPromptEvent | undefined;

// A browser that lacks the display mode of the manifest falls back to another one of these. A page
// in a tab can be fullscreen too, so that one only counts when the app asks for it.
const APP_WINDOWS = [
  "standalone",
  "minimal-ui",
  "window-controls-overlay",
  ...(APP.display === "fullscreen" ? ["fullscreen"] : []),
];

const isInstalled = () =>
  APP_WINDOWS.some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches) ||
  (navigator as { standalone?: boolean }).standalone === true;

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS presents itself as a Mac.
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** Call once, before the first render: the browser fires its event early, and only once. */
export function watchForInstall(): void {
  if (isInstalled()) return installState.set("installed");
  if (isIos()) installState.set("ios");
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // The app offers it at a better time than the browser's own banner.
    promptEvent = event as BeforeInstallPromptEvent;
    installState.set("prompt");
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = undefined;
    installState.set("installed");
  });
}

/** Opens the browser's install dialog. Call from a click. */
export async function install(): Promise<void> {
  const event = promptEvent;
  if (!event) return;
  // An event can be used once. After a refusal the browser may fire a new one later.
  promptEvent = undefined;
  const { outcome } = await event.prompt();
  if (outcome === "dismissed" && !promptEvent) installState.set("none");
}
