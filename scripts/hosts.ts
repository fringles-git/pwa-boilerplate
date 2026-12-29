import type { Config } from "./app-config.ts";

interface Build {
  /** The built index.html. */
  html: string;
  policy: string;
  base: string;
  serverPaths: string[];
}

const CACHE = "public, max-age=31536000, immutable";

/** Files that make a static host answer as server/index.ts does, by name. */
export function hostFiles(host: Config["site"]["host"], build: Build): Record<string, string> {
  const { html, policy, base, serverPaths } = build;
  // They publish the build at the root of a domain, where a page for a folder finds no file.
  if (["netlify", "cloudflare", "azure"].includes(host) && base !== "/") {
    throw new Error(
      `The "${host}" host serves the app from the root of its domain. Set the base to "/", or use the "node" or "github" host for the folder ${base}`,
    );
  }
  const security = {
    "Content-Security-Policy": policy,
    "Strict-Transport-Security": "max-age=31536000",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
  };
  const headers = [
    "/*",
    ...Object.entries(security).map(([name, value]) => `  ${name}: ${value}`),
    "/assets/*",
    `  Cache-Control: ${CACHE}`,
    "/manifest.webmanifest",
    "  Content-Type: application/manifest+json",
    "",
  ].join("\n");

  switch (host) {
    case "node":
      return {};
    case "netlify":
      return { _headers: headers, _redirects: "/* /index.html 200\n" };
    case "cloudflare":
      // Pages opens index.html for unknown addresses by itself, as long as there is no 404.html.
      return { _headers: headers };
    case "azure":
      return {
        "staticwebapp.config.json": JSON.stringify(
          {
            navigationFallback: {
              rewrite: "/index.html",
              exclude: ["/assets/*", ...serverPaths.map((path) => `${path}*`)],
            },
            routes: [{ route: "/assets/*", headers: { "Cache-Control": CACHE } }],
            globalHeaders: security,
            mimeTypes: { ".webmanifest": "application/manifest+json" },
          },
          null,
          2,
        ),
      };
    case "github":
      // It takes no headers, and opens this page for unknown addresses.
      return { "404.html": html };
  }
}
