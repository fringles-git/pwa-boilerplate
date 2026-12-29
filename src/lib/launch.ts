import { APP } from "../app";
import { asset } from "./asset";

// Chromium gives a link to the installed app to the window that is already open, as asked by
// `reuseWindow` in app.config.json. It only brings that window forward: opening the page is left
// to the app, which does it without a reload.

interface LaunchQueue {
  setConsumer(consumer: (launch: { targetURL?: string }) => void): void;
}

const startUrl = asset(APP.startUrl.slice(1));

/** The page to open for a launch, or undefined to stay on the current one. */
export function launchTarget(targetURL: string | undefined, current: string) {
  if (!targetURL || targetURL === current) return undefined;
  const { origin, pathname, search, hash } = new URL(targetURL);
  const path = pathname + search + hash;
  // The app's icon, clicked while it is open: the user wants it back as they left it.
  if (origin !== new URL(current).origin || path === startUrl) return undefined;
  return path;
}

/** Opens the pages that other apps link to. Call once, at startup. */
export function followLaunches(open: (path: string) => void): void {
  const { launchQueue } = window as { launchQueue?: LaunchQueue };
  launchQueue?.setConsumer(({ targetURL }) => {
    const path = launchTarget(targetURL, window.location.href);
    if (path) open(path);
  });
}
