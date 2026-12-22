import { createHash } from "node:crypto";

/**
 * The app's Content-Security-Policy. Inline scripts are allowed by the hash of their content, read
 * from the built page, so nothing has to be updated by hand when one changes.
 */
export function contentSecurityPolicy(html: string, connect: string[] = []): string {
  const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, script]) => `'sha256-${createHash("sha256").update(script!).digest("base64")}'`,
  );
  return [
    "default-src 'self'",
    ["script-src 'self'", ...hashes].join(" "),
    // @ui-sdk adds <style> elements of its own.
    "style-src 'self' 'unsafe-inline'",
    // @ui-sdk/core/web.css draws its icons from data: addresses.
    "img-src 'self' data: blob:",
    ["connect-src 'self'", ...connect].join(" "),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
