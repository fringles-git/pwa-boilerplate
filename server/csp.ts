import { createHash } from "node:crypto";

/**
 * The app's Content-Security-Policy. Inline scripts are allowed by the hash of their content, read
 * from the built page, so nothing has to be updated by hand when one changes.
 */
export function contentSecurityPolicy(html: string, connect: string[] = []): string {
  const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, script]) => `'sha256-${createHash("sha256").update(script!).digest("base64")}'`,
  );
  // Other sites that vite.config.ts allows the app to show files of.
  const remote = /<meta name="remote-sites" content="([^"]*)"/.exec(html)?.[1]?.split(" ") ?? [];
  const allow = (...sources: string[]) => [...new Set([...sources, ...remote])].join(" ");
  return [
    "default-src 'self'",
    ["script-src 'self'", ...hashes].join(" "),
    // @ui-sdk adds <style> elements of its own.
    allow("style-src 'self' 'unsafe-inline'"),
    // @ui-sdk/core/web.css draws its icons from data: addresses.
    allow("img-src 'self' data: blob:"),
    // Without remote sites, these two are as `default-src`.
    ...(remote.length > 0 ? [allow("font-src 'self'"), allow("media-src 'self'")] : []),
    // The service worker loads the remote files, which counts as a connection.
    allow("connect-src 'self'", ...connect),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
