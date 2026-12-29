import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { VitePWA, type ManifestOptions } from "vite-plugin-pwa";
import appConfig from "./app.config.json" with { type: "json" };
import { contentSecurityPolicy } from "./server/csp";
import { respondWith } from "./server/node";
import { createSyncStub } from "./server/sync-stub";
import { ConfigSchema, startsWith } from "./scripts/app-config";
import { hostFiles } from "./scripts/hosts";
import { screenshots } from "./scripts/manifest";
import { setup } from "./setup/plugin"; // setup/
import { EXTENSION, remoteCaches, workerExtension } from "./scripts/worker";
import { APP } from "./src/app";

/** The choices made on the start page. Stops here if app.config.json has a mistake. */
const { window, updates, site, manifest: extraFields } = ConfigSchema.parse(appConfig);

const base = process.env.APP_BASE ?? site.base;
/** Address on the domain of a page of the app. */
const at = (path: string) => base + path.slice(1);

const { direction } = new Intl.Locale(APP.lang).getTextInfo();
const remoteSites = [...new Set(updates.remote.map(({ url }) => new URL(url).origin))];

const pictures = screenshots("public");

/** Package version plus the commit, so a bug report names one exact build. */
function appVersion(): string {
  // Not imported: the setup changes this file along with app.config.json, and the development
  // server would restart twice, the second time while the page reloads.
  const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, "package.json"), "utf8")) as {
    version: string;
  };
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

const headTags: Plugin = {
  name: "head-tags",
  transformIndexHtml: (html) => ({
    html: html.replace('lang="en"', `lang="${APP.lang}" dir="${direction}"`),
    tags: [
      // For search engines and link previews that run no script.
      { tag: "meta", attrs: { name: "description", content: APP.description }, injectTo: "head" },
      { tag: "meta", attrs: { property: "og:title", content: APP.name }, injectTo: "head" },
      {
        tag: "meta",
        attrs: { property: "og:description", content: APP.description },
        injectTo: "head",
      },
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
      ...(remoteSites.length > 0
        ? [
            {
              tag: "meta",
              // Read by server/csp.ts.
              attrs: { name: "remote-sites", content: remoteSites.join(" ") },
              injectTo: "head" as const,
            },
          ]
        : []),
    ],
  }),
};

/** Adds the settings of the host, and prints the policy for one that has no preset. */
function forHost(): Plugin {
  let page = "";
  let connect: string[] = [];
  return {
    name: "for-host",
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
        const html = readFileSync(page, "utf8");
        const policy = contentSecurityPolicy(html, connect);
        const { serverPaths } = updates;
        const files = hostFiles(site.host, { html, policy, base, serverPaths });
        for (const [name, content] of Object.entries(files)) {
          writeFileSync(resolve(page, "..", name), content);
        }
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

const manifest: Partial<ManifestOptions> = {
  name: APP.name,
  short_name: APP.shortName,
  description: APP.description,
  // How browsers recognize the app once installed. Apart from the start page, which may change.
  id: `/${APP.id}`,
  lang: APP.lang,
  dir: direction,
  start_url: at(window.startUrl),
  scope: at(window.scope),
  display: window.display,
  // Left out for "any", which would turn the app even when the device's rotation is locked.
  ...(window.orientation !== "any" && { orientation: window.orientation }),
  ...(window.categories.length > 0 && { categories: window.categories }),
  ...(window.reuseWindow && { launch_handler: { client_mode: "focus-existing" } }),
  ...(window.ownTitleBar &&
    ["standalone", "minimal-ui"].includes(window.display) && {
      display_override: ["window-controls-overlay"],
    }),
  ...(window.shortcuts.length > 0 && {
    shortcuts: window.shortcuts.map((shortcut) => ({
      name: shortcut.name,
      url: at(shortcut.url),
      icons: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }],
    })),
  }),
  // Never point to a store's app instead.
  prefer_related_applications: false,
  theme_color: APP.accent,
  background_color: APP.colors.light,
  ...(pictures.length > 0 && { screenshots: pictures }),
  icons: [
    { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    {
      src: "icon-maskable-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
    { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  ],
  ...extraFields,
};

/**
 * The plugin only adds the manifest to the build. With it in development, the app installs from
 * there too. The service worker stays out: it would answer with files from before your last edit.
 */
const manifestInDev: Plugin = {
  name: "manifest-in-dev",
  apply: "serve",
  configureServer({ middlewares }) {
    middlewares.use(at("/manifest.webmanifest"), (_request, response) => {
      response.setHeader("content-type", "application/manifest+json");
      response.end(JSON.stringify(manifest));
    });
  },
  transformIndexHtml: () => [
    {
      tag: "link",
      attrs: { rel: "manifest", href: at("/manifest.webmanifest") },
      injectTo: "head",
    },
  ],
};

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __AUTO_UPDATE__: JSON.stringify(updates.registerType === "autoUpdate"),
  },
  build: {
    // The libraries are above the default limit of 500 kB.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      // Two files of ui-sdk import each other, which only skips an optional optimization.
      checks: { ineffectiveChunkOptimization: false },
      output: {
        // Whatever the files, src/lib/zod-csp.ts must run before the first schema.
        strictExecutionOrder: true,
        // The libraries of the first page apart: an update only downloads them again
        // when it uses something new from one.
        codeSplitting: {
          groups: [
            {
              name: "libraries",
              test: /node_modules/,
              tags: ["$initial"],
            },
          ],
        },
      },
    },
  },
  // `vp check` also checks the types.
  lint: { options: { typeAware: true, typeCheck: true } },
  test: {
    include: [
      "src/**/*.test.ts",
      "server/**/*.test.ts",
      "scripts/**/*.test.ts",
      "setup/**/*.test.ts",
    ],
  },
  plugins: [
    // Must come before the React plugin so routes are generated first.
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    headTags,
    forHost(),
    syncStub,
    manifestInDev,
    setup, // setup/
    tailwindcss(),
    VitePWA({
      registerType: updates.registerType,
      // Everything is in `globPatterns` already.
      includeManifestIcons: false,
      manifest,
      workbox: {
        globPatterns: [`**/*.{${["js", "css", "html", "svg", ...updates.files].join()}}`],
        // Only the install dialog shows them, online.
        globIgnores: ["screenshots/**", EXTENSION],
        importScripts: workerExtension("public"),
        runtimeCaching: remoteCaches(updates.remote),
        // Control the page from the first visit, so it works offline without a reload.
        clientsClaim: true,
        // Opening a server address, such as a sign-in callback, must reach the server.
        navigateFallbackDenylist: updates.serverPaths.map((path) => startsWith(at(path))),
      },
    }),
  ],
});
