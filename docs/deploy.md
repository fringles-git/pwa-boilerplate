# Deploy

`pnpm build`, then `pnpm start`. `server/index.ts` works on any Node.js host, and only needs `dist/`, `server/` and `package.json`: no `node_modules`. A host that asks for a JavaScript file to start, such as Hostinger, takes `server/start.js`. It serves the app with its cache and security headers, on `PORT`. Its other options are at the top of the file.

`site`, in `app.config.json`, says where the app goes:

- **`host`**: `"netlify"`, `"cloudflare"` (Pages) or `"azure"` (Static Web Apps) add the host's own settings to the build, with everything listed below. `"github"` (Pages) adds the page for unknown addresses, but that host sends no headers, so the app has no Content-Security-Policy there. `"node"`, the default, is this server.
- **`base`**: `"/"`, or the folder of the domain, such as `"/my-app/"` on GitHub Pages. Netlify, Cloudflare and Azure only take `"/"`. The other addresses in `app.config.json` start from it. `APP_BASE`, when set, replaces it for one build.

Installing needs HTTPS, everywhere but on `localhost`. On any other host, also send:

- `sw.js`, `index.html` and `manifest.webmanifest` with `Cache-Control: no-cache`, or updates arrive late.
- `manifest.webmanifest` as `application/manifest+json`.
- `index.html` for every address that is not a file.
- The Content-Security-Policy below.
- `Strict-Transport-Security: max-age=31536000`, once the site works over HTTPS: browsers then refuse plain HTTP for a year.

The Content-Security-Policy refuses every script that is not the app's. The one inline script, which applies the theme before the first paint, is allowed by a hash that the server computes from the build: there is nothing to update by hand. On another host, send the policy that `pnpm build` prints. It keeps `'unsafe-inline'` for styles, since ui-sdk adds `<style>` elements. If the app calls another origin, list it in `CSP_CONNECT_SRC`.

## Preview the build

`pnpm build && pnpm start`, then open http://localhost:3000. Offline use and updates only work there, not in `pnpm dev`, which has no service worker. The server reads `dist/` once, so restart it after each build.

## Stores

An installable site needs no store. To be in one too, enter the address of the deployed app at [pwabuilder.com](https://www.pwabuilder.com/): it checks the app, then makes the packages for Google Play, the Microsoft Store and, as an experiment, the App Store.

For Google Play, save the `assetlinks.json` it gives you in `public/.well-known/`, or the app opens with an address bar. `server/index.ts` serves it as it is.

It will suggest more fields for the manifest. Add shortcuts, a share target or file handlers in [`app.config.json`](pwa.md#share-files-and-links) once a page of your app answers them.
