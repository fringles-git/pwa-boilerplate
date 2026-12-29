import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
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

/**
 * Your own events of the service worker, if you have any: see docs/pwa.md. The hash changes the
 * service worker along with the file, which the browser could otherwise read from its cache.
 */
export function workerExtension(publicDir: string): string[] {
  const file = join(publicDir, EXTENSION);
  if (!existsSync(file)) return [];
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8);
  return [`${EXTENSION}?v=${hash}`];
}
