# Sync

Off by default. To turn it on, set `VITE_SYNC_URL` when building the app. In development:

```sh
cp .env.example .env.local
pnpm dev
```

`server/sync-stub.ts` then answers, from memory. Every write is queued in an outbox and sent in the background, including what the app saved before sync was on. The app shows what is waiting, and what the server refused.

## Try it with the production server

`pnpm start` does not answer `/api/sync`, unless you ask for that same example, and the app only syncs when built with an address:

```sh
VITE_SYNC_URL=/api/sync pnpm build
SYNC_STUB=1 pnpm start
```

In PowerShell:

```powershell
$env:VITE_SYNC_URL = "/api/sync"; pnpm build
$env:SYNC_STUB = "1"; pnpm start
```

The example forgets everything when it stops, and checks nobody's identity: never turn it on in production.

## Your server

For production, write your own endpoint. `src/sync/contract.ts` is the whole agreement, and the stub shows the rules in 50 lines. It takes a standard `Request`, so it can move to Hono, a Cloudflare Worker or Deno.

- Check who is asking, and store each user's records apart. The stub does neither.
- Confirm a `changeId` you already have, and ignore a change whose `changedAt` is older than yours.
- A `delete` may name a record you never saw, and an `upsert` may follow a `delete` (undo).
- 400, 403, 409, 413 and 422 set the change aside until the user retries. 401 pauses everything and asks to sign in. Anything else is retried, with a growing delay.

**Sync only sends.** Nothing downloads the server's data, so a second device starts empty.

To remove the module: delete `src/sync/`, `server/sync-stub.ts`, and what the type checker then reports.

## Sign-in

Each user has their own local database, so two people on one device never see or send each other's data. Call `switchUser(user.id)` from `src/lib/account.ts` after a sign-in, and `switchUser(null)` after a sign-out: every tab reloads on that user's data. Pass `headers` to `createSync` to send a token. What was created before the first sign-in stays in the signed-out database.
