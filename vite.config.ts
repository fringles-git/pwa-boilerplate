import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { VitePWA, type ManifestOptions } from "vite-plugin-pwa";
import pkg from "./package.json" with { type: "json" };
import { contentSecurityPolicy } from "./server/csp";
import { respondWith } from "./server/node";
import { createSyncStub } from "./server/sync-stub";
import { setup } from "./scripts/setup";
import { APP } from "./src/app";

/**
 * When a new version applies. "prompt": when the user agrees to reload, so nothing they are typing
 * is lost. "autoUpdate": as soon as it is downloaded, by reloading every open page.
 */
const registerType: "prompt" | "autoUpdate" = "prompt";

/** Files available offline, besides the scripts, styles, pages and SVG that the app needs. */
const optionalFiles: string[] = ["png", "jpg", "webp", "avif", "woff2"];

/** Addresses that go to the server instead of opening the app, such as a sign-in callback. */
const navigateFallbackDenylist: RegExp[] = [/^\/api\//];

/** How the installed app opens. Its names and colors come from src/app.ts. */
const manifest: Partial<ManifestOptions> = {
  display: "standalone",
  orientation: "any",
  start_url: "/",
  scope: "/",
  categories: [],
};

/** Package version plus the commit, so a bug report names one exact build. */
function appVersion(): string {
  try {
    const commit = execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] });
    return `${pkg.version} (${commit.toString().trim()})`;
  } catch {
    return pkg.version; // Built without git, for example from an archive.
  }
}

/**
 * Applies a forced theme before the first paint: the app's script loads too late and the page
 * would flash. Reads what src/store/ui.ts saves.
 */
const themeScript = `try {
  const { theme } = JSON.parse(localStorage.getItem(${JSON.stringify(`${APP.id}-ui`)})).state;
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}`;

const themeBeforePaint: Plugin = {
  name: "theme-before-paint",
  transformIndexHtml: () => [
    ...(["light", "dark"] as const).map((scheme) => ({
      tag: "meta",
      attrs: {
        name: "theme-color",
        content: APP.colors[scheme],
        media: `(prefers-color-scheme: ${scheme})`,
        "data-scheme": scheme,
      },
      injectTo: "head" as const,
    })),
    { tag: "style", children: `:root{--hue:${APP.hue}}`, injectTo: "head" },
    { tag: "script", children: themeScript, injectTo: "head" },
  ],
};

/** Prints the policy for hosts other than server/index.ts, which works it out by itself. */
function printPolicy(): Plugin {
  let page = "";
  let connect: string[] = [];
  return {
    name: "print-csp",
    apply: "build",
    configResolved({ root, build, env }) {
      page = resolve(root, build.outDir, "index.html");
      const syncUrl: unknown = env.VITE_SYNC_URL;
      connect =
        typeof syncUrl === "string" && URL.canParse(syncUrl) ? [new URL(syncUrl).origin] : [];
    },
    closeBundle: {
      order: "post",
      sequential: true,
      handler() {
        const policy = contentSecurityPolicy(readFileSync(page, "utf8"), connect);
        console.log(`\nContent-Security-Policy: ${policy}\n`);
      },
    },
  };
}

/** Answers `VITE_SYNC_URL` in development when it is an address of the app itself. */
const syncStub: Plugin = {
  name: "sync-stub",
  apply: "serve",
  configureServer({ config, middlewares }) {
    const url: unknown = config.env.VITE_SYNC_URL;
    if (typeof url !== "string" || !url.startsWith("/")) return;
    const handler = createSyncStub();
    middlewares.use(url, (request, response, next) => {
      respondWith(handler, request, response).catch(next);
    });
  },
};

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __AUTO_UPDATE__: JSON.stringify((registerType as string) === "autoUpdate"),
  },
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts", "scripts/**/*.test.ts"],
  },
  plugins: [
    // Must come before the React plugin so routes are generated first.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    themeBeforePaint,
    printPolicy(),
    syncStub,
    setup({ app: APP, manifest, registerType, optionalFiles, navigateFallbackDenylist }),
    tailwindcss(),
    VitePWA({
      registerType,
      // Everything is in `globPatterns` already.
      includeManifestIcons: false,
      manifest: {
        name: APP.name,
        short_name: APP.shortName,
        description: APP.description,
        id: "/",
        start_url: manifest.start_url,
        scope: manifest.scope,
        display: manifest.display,
        // Left out for "any", which would turn the app even when the device's rotation is locked.
        ...(manifest.orientation !== "any" && { orientation: manifest.orientation }),
        categories: manifest.categories,
        theme_color: APP.accent,
        background_color: APP.colors.light,
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
      workbox: {
        globPatterns: [`**/*.{${["js", "css", "html", "svg", ...optionalFiles].join()}}`],
        // Control the page from the first visit, so it works offline without a reload.
        clientsClaim: true,
        navigateFallbackDenylist,
      },
    }),
  ],
});
