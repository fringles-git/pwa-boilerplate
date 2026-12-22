import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { VitePWA } from "vite-plugin-pwa";
import pkg from "./package.json" with { type: "json" };
import { contentSecurityPolicy } from "./server/csp";
import { respondWith } from "./server/node";
import { createSyncStub } from "./server/sync-stub";
import { APP } from "./src/app";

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
  },
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts"],
  },
  plugins: [
    // Must come before the React plugin so routes are generated first.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    themeBeforePaint,
    printPolicy(),
    syncStub,
    tailwindcss(),
    VitePWA({
      // A new version waits until the user reloads (src/lib/app-update.ts). Replacing the files of
      // an open page would force a reload on its next navigation, and lose what is being typed.
      registerType: "prompt",
      // Everything is in `globPatterns` already.
      includeManifestIcons: false,
      manifest: {
        name: APP.name,
        short_name: APP.shortName,
        description: APP.description,
        id: "/",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: APP.colors.light,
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
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,webp,avif,woff2}"],
        // Control the page from the first visit, so it works offline without a reload.
        clientsClaim: true,
        // Opening a server address, such as a sign-in callback, must reach the server.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});
