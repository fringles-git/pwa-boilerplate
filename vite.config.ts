import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { VitePWA } from "vite-plugin-pwa";
import appConfig from "./app.config.json" with { type: "json" };
import pkg from "./package.json" with { type: "json" };
import { contentSecurityPolicy } from "./server/csp";
import { respondWith } from "./server/node";
import { createSyncStub } from "./server/sync-stub";
import { ConfigSchema, startsWith } from "./scripts/app-config";
import { setup } from "./scripts/setup";
import { APP } from "./src/app";

/** The choices made on the start page. Stops here if app.config.json has a mistake. */
const { window, updates } = ConfigSchema.parse(appConfig);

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
    __AUTO_UPDATE__: JSON.stringify(updates.registerType === "autoUpdate"),
  },
  // `vp check` also checks the types.
  lint: { options: { typeAware: true, typeCheck: true } },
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
    setup,
    tailwindcss(),
    VitePWA({
      registerType: updates.registerType,
      // Everything is in `globPatterns` already.
      includeManifestIcons: false,
      manifest: {
        name: APP.name,
        short_name: APP.shortName,
        description: APP.description,
        id: "/",
        start_url: window.startUrl,
        scope: window.scope,
        display: window.display,
        // Left out for "any", which would turn the app even when the device's rotation is locked.
        ...(window.orientation !== "any" && { orientation: window.orientation }),
        categories: window.categories,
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
        globPatterns: [`**/*.{${["js", "css", "html", "svg", ...updates.files].join()}}`],
        // Control the page from the first visit, so it works offline without a reload.
        clientsClaim: true,
        // Opening a server address, such as a sign-in callback, must reach the server.
        navigateFallbackDenylist: updates.serverPaths.map(startsWith),
      },
    }),
  ],
});
