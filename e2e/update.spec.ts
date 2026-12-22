import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, readyOffline, test } from "./test";

/** The tests follow the choice made in vite.config.ts. */
const autoUpdate = /^const registerType\b.* = "autoUpdate";$/m.test(
  readFileSync("vite.config.ts", "utf8").replaceAll("\r", ""),
);

/** Serves the app, with a service worker that changes when `version` does, like a deploy. */
let server: Server;
let url: string;
let version = 1;

test.beforeEach(async ({ baseURL }) => {
  version = 1;
  server = createServer(async (request, response) => {
    const answer = await fetch(new URL(request.url ?? "/", baseURL));
    const body = Buffer.from(await answer.arrayBuffer());
    response.writeHead(answer.status, {
      "content-type": answer.headers.get("content-type") ?? "text/plain",
      "cache-control": "no-cache",
    });
    response.end(request.url === "/sw.js" ? `${body.toString()}\n// Version ${version}` : body);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

test.afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

test("a new version waits until the user reloads, in every tab", async ({ context, page }) => {
  test.skip(autoUpdate, "registerType is autoUpdate");
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto(url);
    await readyOffline(tab);
    await expect(tab.getByText("A new version is available")).toBeHidden();
    await tab.evaluate(() => document.body.setAttribute("data-old", ""));
  }

  version = 2;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  for (const tab of [page, other]) {
    await expect(tab.getByText("A new version is available")).toBeVisible();
    await expect(tab.locator("body[data-old]")).toBeAttached();
  }

  // Reloading by hand keeps the offer.
  await page.reload();
  await expect(page.getByText("A new version is available")).toBeVisible();

  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.getByText("A new version is available")).toBeHidden();
  const waiting = () =>
    page.evaluate(async () => (await navigator.serviceWorker.ready).waiting !== null);
  expect(await waiting()).toBe(false);

  // The other tab was left alone, and can still reload.
  await expect(other.locator("body[data-old]")).toBeAttached();
  await other.getByRole("button", { name: "Reload" }).click();
  await expect(other.locator("body[data-old]")).not.toBeAttached();
  await expect(other.getByText("A new version is available")).toBeHidden();
});

test("a new version reloads every tab once", async ({ context, page }) => {
  test.skip(!autoUpdate, "registerType is prompt");
  const other = await context.newPage();
  const loads = new Map([page, other].map((tab) => [tab, 0]));
  for (const tab of [page, other]) {
    tab.on("load", () => loads.set(tab, loads.get(tab)! + 1));
    await tab.goto(url);
    await readyOffline(tab);
    await tab.evaluate(() => document.body.setAttribute("data-old", ""));
  }

  version = 2;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  for (const tab of [page, other]) {
    await expect(tab.locator("body[data-old]")).not.toBeAttached();
    await expect(tab.getByRole("main")).toBeVisible();
    await expect(tab.getByText("A new version is available")).toBeHidden();
  }
  expect([...loads.values()]).toEqual([2, 2]);
});
