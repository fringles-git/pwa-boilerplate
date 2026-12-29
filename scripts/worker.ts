import { existsSync } from "node:fs";
import { join } from "node:path";
import { startsWith, type Config } from "./app-config.ts";

/** Keeps files of other sites on the device, once they have been shown. */
export const remoteCaches = (remote: Config["updates"]["remote"]) =>
  remote.map(({ url, strategy }) => ({
    urlPattern: startsWith(url),
    handler: strategy === "refresh" ? ("StaleWhileRevalidate" as const) : ("NetworkFirst" as const),
    options: {
      cacheName: `remote ${url}`,
      expiration: { maxEntries: 100, purgeOnQuotaError: true },
      // 0 is what a page gets to see of an image from another site.
      cacheableResponse: { statuses: [0, 200] },
    },
  }));

export const EXTENSION = "worker-extension.js";

/** Your own events of the service worker, if you have any: see the README. */
export const workerExtension = (publicDir: string) =>
  existsSync(join(publicDir, EXTENSION)) ? [EXTENSION] : [];
