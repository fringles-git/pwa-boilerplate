// Serves the built app with its security headers: `pnpm build && pnpm start`. No dependencies.
//
//   PORT              3000 by default
//   DIST              folder of the build, `dist` by default
//   CSP_CONNECT_SRC   other origins the app may call, separated by spaces
//   SYNC_STUB=1       answers /api/sync from memory, for development and tests only
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { contentSecurityPolicy } from "./csp.ts";
import { respondWith } from "./node.ts";

const TYPES: Record<string, string> = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const COMPRESSED = new Set([".css", ".html", ".js", ".json", ".svg", ".txt", ".webmanifest"]);

const dist = resolve(process.env.DIST ?? "dist");

// Read once at startup. Only these files can be served, whatever address is asked for.
const files = new Map(
  readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = resolve(entry.parentPath, entry.name);
      const content = readFileSync(path);
      const extension = extname(path);
      return [
        path.slice(dist.length).replaceAll("\\", "/"),
        {
          content,
          brotli: COMPRESSED.has(extension) ? brotliCompressSync(content) : undefined,
          type: TYPES[extension] ?? "application/octet-stream",
          etag: `"${createHash("sha256").update(content).digest("base64url")}"`,
        },
      ];
    }),
);
const page = files.get("/index.html");
if (!page) throw new Error(`No index.html in ${dist}. Run the build first.`);

// The build knows which folder of the domain it is for.
const base = /<script[^>]* src="(\/[^"]*?)assets\//.exec(page.content.toString())?.[1] ?? "/";

const securityHeaders = {
  "content-security-policy": contentSecurityPolicy(
    page.content.toString(),
    process.env.CSP_CONNECT_SRC?.split(" ").filter(Boolean),
  ),
  // Browsers ignore it over plain HTTP, so it does nothing on localhost.
  "strict-transport-security": "max-age=31536000",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
};

// Loaded only when asked for: it needs Zod and src/, which a deployment can leave out.
const syncStub =
  process.env.SYNC_STUB === "1" ? (await import("./sync-stub.ts")).createSyncStub() : undefined;

const server = createServer((request, response) => {
  const address = (request.url ?? "/").split("?")[0]!;
  for (const [name, value] of Object.entries(securityHeaders)) response.setHeader(name, value);

  if (!address.startsWith(base)) {
    const missesSlash = `${address}/` === base;
    response.writeHead(missesSlash ? 302 : 404, missesSlash ? { location: base } : {}).end();
    return;
  }
  const path = address.slice(base.length - 1);

  if (path.startsWith("/api/")) {
    if (path === "/api/sync" && syncStub) {
      respondWith(syncStub, request, response).catch(() => response.destroy());
      return;
    }
    response.writeHead(404, { "content-type": "application/json" });
    response.end('{"error":"Not found"}');
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { allow: "GET, HEAD" }).end();
    return;
  }

  // The app's own addresses all open its page. A missing file must stay a 404.
  const isPage = request.headers.accept?.includes("text/html") || extname(path) === "";
  const file = files.get(path) ?? (isPage ? page : undefined);
  if (!file) {
    response.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    return;
  }

  response.setHeader("content-type", file.type);
  response.setHeader("etag", file.etag);
  response.setHeader("vary", "accept-encoding");
  response.setHeader(
    "cache-control",
    // Files in /assets/ have a hash of their content in their name.
    path.startsWith("/assets/") && file !== page
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  );
  if (request.headers["if-none-match"] === file.etag) {
    response.writeHead(304).end();
    return;
  }
  const brotli = /\bbr\b/.test(String(request.headers["accept-encoding"])) && file.brotli;
  if (brotli) response.setHeader("content-encoding", "br");
  const body = brotli || file.content;
  response.setHeader("content-length", body.length);
  response.writeHead(200).end(request.method === "HEAD" ? undefined : body);
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, () => console.log(`Serving ${dist} on http://localhost:${port}`));
