# Changelog

## Unreleased

- Security: `seroval`, which TanStack Router brings, and `glob`, used by the build, are updated for their December 2026 advisories.
- `server/start.js` starts the server on hosts that ask for a JavaScript file, such as Hostinger.
- Fixed: with the settings of Netlify, Cloudflare or Azure, an app in a folder of its domain was built but could not load. The build now stops and says why.
- **Changed:** the setup of a new app is one folder, `setup/`, that you can delete with the few lines that import it. Its to-do list became links to the guides. In a project already set up, the setup shows once more: open its last screen and finish it.
- **Changed:** the README is shorter, and the details are in `docs/`.
- The e2e tests are in five files by subject. Chrome's own check that the app can be installed now runs on the production build too.
- Removed the `lint` script: `pnpm check` covers it.
- `lang`, in `app.config.json` and in the setup: the language of the page and the manifest, with its direction.
- `updates.remote`: files of other sites, allowed by the Content-Security-Policy and kept for offline.
- `public/worker-extension.js` adds your own events to the service worker, such as push notifications. Changing it updates the installed app like any other change.
- "Share the app" in the settings, and `manifest` in `app.config.json` for any other field: `share_target`, `file_handlers`, `protocol_handlers`.
- The e2e tests check every page and setup screen with axe.
- `site`, in `app.config.json`: settings for Netlify, Cloudflare Pages, Azure Static Web Apps and GitHub Pages, and an app in a folder of its domain.
- VS Code: recommended extensions, and a launch configuration for `pnpm dev`.
- **Changed:** the manifest's `id` is the app's `id` instead of `/`, so that two apps can be installed from `localhost`. To browsers, it is another app: on a live one, set it back to `/` in `vite.config.ts`.
- Links to the installed app open in the window it already has, without a reload. See `reuseWindow`.
- Shortcuts in the menu of the app's icon, and `ownTitleBar` to use the space of the title bar on computers. The setup has all three.
- Pages fade into each other, unless the device asks for less motion.
- Buttons and fields are 44px high on touch screens.
- The description is in the page itself, for search engines and link previews.
- The setup has an end: its last screen installs the app, downloads it built as a .zip, and opens it.
- Fixed: the app could not be installed from `pnpm dev`.
- Fixed: the page could go blank after renaming the app in the setup.
- Fixed: a click right after saving a screen was lost while the development server restarted.
- The home page is the start of an app, no longer a list of tasks for its developer.
- `pnpm screenshots` takes the pictures of the app that browsers show when installing. They stay out of the offline files.
- An update downloads the libraries again only when it uses something new from one.
- Fixed: an app installed with `minimal-ui` or `fullscreen` still offered to install itself.
- The README explains how to publish to the stores with PWABuilder.
- `pnpm check` also checks the types, with type-aware lint rules, so there is no `typecheck` script anymore.
- CI fails when a dependency asks to run a script or to instruct coding agents, until `pnpm approve` records an answer.
- Requires Node.js 24.11 or newer, except 25, as Vite+ does.

## 0.1.0

First version, rebuilt from `pwa-boilerplate-old`:

- Local data store on Dexie, without sync fields in the records.
- Sync as an optional module, off by default, with a server example.
- Import of backups, checked with Zod and migrated from older versions.
- One color for the app, its manifest and its icons, picked on the start page or with `pnpm theme`.
- `registerType: "autoUpdate"` in `app.config.json` reloads open pages on a new version, instead of asking.
- Start page that sets up a new app in five screens, in development, and saves `app.config.json`. No sample feature to remove.
- Responsive shell: side navigation, or a bar at the bottom of small screens.
- Offline badge, install invitation and update notice.
- Production server that sends the Content-Security-Policy with the hash of the inline script, and `Strict-Transport-Security`.
- Dependabot: monthly updates, with `@ui-sdk` betas apart.
