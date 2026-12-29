# Install, manifest, offline and updates

The home page invites to install the app where the browser allows it, until it is dismissed. The settings keep the offer. Safari on iOS has no install dialog, so the app explains the Share menu.

The version in the settings is the one in `package.json`, plus the commit it was built from.

## Manifest

`lang`, in `app.config.json`, is the language of the text you write, such as `fr`. A language read from right to left also turns the page around. The starter's own text stays in English until you translate it.

`window`, in `app.config.json`. The names, the description and the colors of the manifest come from the same file.

| Field         | Default      | Change it when                                                                                   |
| ------------- | ------------ | ------------------------------------------------------------------------------------------------ |
| `display`     | `standalone` | `minimal-ui` adds back and reload buttons, `fullscreen` suits games.                             |
| `orientation` | `any`        | The app only works in `portrait` or `landscape`. iOS ignores it.                                 |
| `startUrl`    | `/`          | The installed app should open on another page.                                                   |
| `scope`       | `/`          | The app does not own the whole domain. Pages outside it open with browser controls.              |
| `categories`  | `[]`         | You publish to a store, for example `["productivity"]`.                                          |
| `reuseWindow` | `true`       | Each link to the installed app should open a window of its own.                                  |
| `ownTitleBar` | `false`      | On computers, the app should use the space of the title bar. Needs `standalone` or `minimal-ui`. |
| `shortcuts`   | Settings     | Other pages should be in the menu of the app's icon: `{ "name": "New note", "url": "/new" }`.    |

The manifest's `id` comes from the app's `id`. Leave it alone once the app is live: it is how browsers recognize an installed app, even if its start page changes.

With `reuseWindow`, `src/lib/launch.ts` opens the linked page in the window that is already there, without a reload. The app's icon only brings that window back. With `ownTitleBar`, the user turns it on from the window's title bar, and `--title-bar`, in `src/styles.css`, is the height it takes. Only Chromium browsers have either.

Android crops `icon-maskable-512.png` to its own shape. In Chrome's DevTools, Application > Manifest > "Show only the minimum safe area for maskable icons" shows whether the drawing fits.

## Share, files and links

"Share the app", in the settings, opens the device's share sheet, or copies the link. `share()`, in `src/lib/share.ts`, does the same for your own pages.

`manifest`, in `app.config.json`, takes any other field of the manifest, as it is. Each needs a page of yours to receive what it brings, so none is set. For example, to be in the share sheet of other apps:

```json
"manifest": {
  "share_target": { "action": "/new", "params": { "title": "title", "text": "text", "url": "url" } }
}
```

The page `/new` then finds them in its search parameters. `protocol_handlers` works the same way. With `file_handlers`, the files come with the launch: add `files` to what `src/lib/launch.ts` reads. In a [folder of the domain](deploy.md), write these addresses in full.

## Screenshots

Chrome and Edge show them in the install dialog, and stores ask for them. Once your app has its own pages:

```sh
pnpm screenshots settings   # builds, then takes the home page, plus the pages you name
pnpm build                  # adds them to the manifest
```

They land in `public/screenshots/`, wide for computers and narrow for phones. The app opens empty in them, so replace them with your own pictures if that sells it short: any PNG in that folder is used. Keep one shape for all the wide ones, and one for all the narrow ones. They are never downloaded for offline use.

## Offline and updates

`updates`, in `app.config.json`:

- **`registerType`**: when a new version applies.
  - `"prompt"`, the default: it waits, and the app offers to reload. Nothing being typed is lost, so keep it for an app with forms.
  - `"autoUpdate"`: every open page reloads as soon as it is downloaded. Unsaved input is lost.
- **`files`**: the images and fonts available offline, by extension, besides the scripts, styles, pages and SVG that always are. Everything listed downloads on the first visit, so leave out large files.
- **`serverPaths`**: addresses starting like this always go to the server instead of opening the app. `/api/` already does. Add any other, such as a sign-in callback.

- **`remote`**: files of other sites, such as avatars, that the app may show. They stay available offline once they have been shown. `"refresh"` shows the kept one at once and updates it, `"network"` only uses it offline:

  ```json
  "remote": [{ "url": "https://images.example.com/avatars/", "strategy": "refresh" }]
  ```

  The Content-Security-Policy then allows that site for images, fonts, media and requests, and no other. If the site allows it (CORS), add `crossOrigin="anonymous"` to the `<img>`: Chromium counts files it cannot read as several megabytes each. Do not list an API that answers differently to each user: the next one on the device could see the answers. Records belong in [Data](data.md), which is offline already.

An app left open looks for a new version every hour.

The service worker is generated, so there is none to maintain. For events of your own, such as push notifications, create `public/worker-extension.js`. It is a plain script that the build adds to the service worker:

```js
self.addEventListener("push", (event) => {
  const { title, body } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, icon: "icon-192.png" }));
});
```
