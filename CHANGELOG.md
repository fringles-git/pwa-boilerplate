# Changelog

## 0.1.0

First version, rebuilt from `pwa-boilerplate-old`:

- Local data store on Dexie, without sync fields in the records.
- Sync as an optional module, off by default, with a server example.
- Import of backups, checked with Zod and migrated from older versions.
- One color for the app, its manifest and its icons, picked on the start page or with `pnpm theme`.
- `registerType: "autoUpdate"` in `vite.config.ts` reloads open pages on a new version, instead of asking.
- Home page with the steps to start a new app, ticked off as you go. In development, it sets up the name, color, manifest and offline strategy in the project's files. No sample feature to remove.
- Responsive shell: side navigation, or a bar at the bottom of small screens.
- Offline badge, install invitation and update notice.
- Production server that sends the Content-Security-Policy with the hash of the inline script.
