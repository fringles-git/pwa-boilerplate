# PWA Boilerplate

A starter for installable apps that work offline, in React 19, TanStack Router, Dexie, Zod and Tailwind v4.

```sh
npm install -g pnpm   # then switches to the version pinned in package.json
pnpm install
pnpm dev              # opens on a setup: name, color, icon, window, updates
```

Requires Node.js 24.11 or newer, except 25.

## What you get

Compared with [pwa-starter](https://github.com/pwa-builder/pwa-starter), in its version of July 2026:

- **Offline, with Workbox in the build**. pwa-starter's service worker loads it from Google's CDN.
- **A strict Content-Security-Policy**: the one inline script is allowed by its SHA-256, computed for you. pwa-starter sends none.
- **Every icon**: PNG, maskable, SVG and Apple, drawn from one SVG, with their sizes tested. pwa-starter has four PNG, none of them maskable.
- **Data on the device**, in Dexie: checked by Zod, with migrations, export and import. pwa-starter stores nothing.
- **Optional sync**, with an outbox and retries. While off, its engine stays out of the build. pwa-starter has none.
- **Tested in Chromium**: whether it can be installed, offline, updates, and accessibility with axe. pwa-starter has no tests.

## Scripts

| Script        | Purpose                                                       |
| ------------- | ------------------------------------------------------------- |
| `dev`         | Development server, with the setup                            |
| `build`       | Production build, in `dist/`                                  |
| `start`       | Serves `dist/` as in production, on port 3000                 |
| `verify`      | Build, format, lint, types and unit tests: run before pushing |
| `check`       | Format, lint and types                                        |
| `format`      | Formats the code                                              |
| `test`        | Unit tests                                                    |
| `test:e2e`    | Playwright tests, on the production build and server          |
| `icons`       | Renders the PNG icons from `public/icon.svg`                  |
| `screenshots` | Takes pictures of the app for the install dialog              |
| `theme`       | Changes the color of the app, its manifest and its icons      |

## Guides

- [Data](docs/data.md): entities, reads and writes, migrations.
- [Sync](docs/sync.md): send the data to your server, sign-in.
- [Deploy](docs/deploy.md): Node.js and static hosts, headers, stores.
- [PWA](docs/pwa.md): manifest, sharing, screenshots, offline, updates, push.

## Start a new app

The first four screens of the setup save your choices in `app.config.json`: name and color, icon, window, updates. On the last one you can:

- **Install** the app on your device, to see how it looks. That copy only works while `pnpm dev` runs.
- **Download** it, built, as a .zip with its server and how to upload it. See [Deploy](docs/deploy.md).
- **Finish**, which opens the app's own home page. "Change the setup" there brings the screens back.

Then, in the code:

1. Describe your data in `src/entities.ts`. See [Data](docs/data.md).
2. Add your pages in `src/routes/`, and the main ones to `src/shell/navigation.tsx`.
3. Replace `src/features/home/home-page.tsx`, [take screenshots](docs/pwa.md#screenshots), and [deploy](docs/deploy.md).

### Remove the setup

It only runs in development, so nothing of it is in a build. Once you no longer need it, delete the `setup/` folder and the lines marked `setup/` in `vite.config.ts` and `src/routes/index.tsx`. Then run `pnpm format` and `pnpm check`, which finds any you forgot.

### Without the browser

- Edit `app.config.json`, described in [PWA](docs/pwa.md). Set `name` in `package.json` to the id too.
- `pnpm theme` picks a random color, and `pnpm theme 250` a hue of your choice. Text stays readable with every hue.
- For an icon of your own, replace `public/icon.svg` and run `pnpm icons`. `icon.padding` and `icon.background` apply where a phone crops it.

The tests of saving, import, export and sync bring their own entity and page, in `e2e/fixture/`, so they keep working whatever your app becomes.

## Structure

- `app.config.json`: the app's identity, colors, manifest and updates, checked by `scripts/app-config.ts`. `src/app.ts` gives the app what it needs of it.
- `src/entities.ts`: its entities, tables and migrations. `src/db.ts`: the database and store made from them.
- `src/routes/`: one file per address. `src/features/`: what the pages show, one folder per feature.
- `src/shell/`: what surrounds the pages: navigation, notices, install, error and not found pages.
- `src/ui/`: shared components. ui-sdk's own come from their entry, such as `@ui-sdk/react/button`.
- `src/data/`: the local store, backups and migrations. `src/sync/`: the optional sync module.
- `src/store/ui.ts`: preferences of this device, in local storage. Never the app's data.
- `setup/`: the setup of a new app, only in development. See [Remove the setup](#remove-the-setup).
- `server/`: the production server, its Content-Security-Policy and the sync example.

`@ui-sdk` is a beta: any release can break something, so read its changelog before `pnpm update`. Until then, `pnpm-lock.yaml` keeps the installed version.

`src/routeTree.gen.ts` is generated by `dev` and `build`, and git-ignored: run one of them before `check` on a fresh clone.

`pnpm check` covers the format, lint and types in one go. `lint`, in `vite.config.ts`, turns on the rules that need types.

`pnpm permissions check` fails when a dependency asks to run a script or to give instructions to coding agents. Answer with `pnpm approve`, which records it in `pnpm-workspace.yaml`. The skills of TanStack Router and ui-sdk are turned off there: `pnpm permissions approve @ui-sdk/core` turns one on.
