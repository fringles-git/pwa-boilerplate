import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import config from "../app.config.json" with { type: "json" };
import { APP } from "../src/app";
import { expect, heading, installErrors, readyOffline, test } from "./test";

test.describe("install", () => {
  /** Browsers decide when to fire this event, and not in tests. */
  async function offerInstall(page: Page, outcome: "accepted" | "dismissed") {
    await expect(heading(page)).toBeVisible();
    await page.evaluate((outcome) => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      const prompt = async () => {
        document.body.dataset.prompted = "";
        return { outcome };
      };
      window.dispatchEvent(Object.assign(event, { prompt }));
      if (!event.defaultPrevented) throw new Error("The browser would show its own banner");
    }, outcome);
  }

  test("Chrome has nothing against installing the app", async ({ page }) => {
    await page.goto("/");
    await expect(async () => expect(await installErrors(page)).toEqual([])).toPass();
  });

  test("the invitation opens the browser's install dialog", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
    await offerInstall(page, "accepted");
    await page.getByRole("button", { name: "Install app" }).click();
    await expect(page.locator("body[data-prompted]")).toBeAttached();
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByText("The app is installed.")).toBeVisible();
  });

  test("once dismissed, it stays away but the settings keep the offer", async ({ page }) => {
    await page.goto("/");
    await offerInstall(page, "dismissed");
    await page.getByRole("button", { name: "Dismiss install invitation" }).click();
    await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();

    await page.reload();
    await offerInstall(page, "dismissed");
    await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Install app" }).click();
    await expect(page.locator("body[data-prompted]")).toBeAttached();
  });

  test.describe("on an iPhone", () => {
    test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/604.1" });

    test("explains the Share menu, since the page cannot open a dialog", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByText("Add to Home Screen")).toBeVisible();
      await expect(page.getByRole("button", { name: "Install app" })).toBeHidden();
    });
  });

  for (const mode of ["standalone", "minimal-ui"]) {
    test(`knows it is installed in a ${mode} window`, async ({ page }) => {
      // Chromium cannot emulate the display mode.
      await page.addInitScript((mode) => {
        const matchMedia = window.matchMedia.bind(window);
        window.matchMedia = (query) =>
          matchMedia(query === `(display-mode: ${mode})` ? "all" : query);
      }, mode);
      await page.goto("/settings");
      await expect(page.getByText("The app is installed.")).toBeVisible();
    });
  }
});

test.describe("manifest", () => {
  test("the manifest has what stores ask of every app", async ({ request }) => {
    // What pwabuilder.com requires or recommends, but screenshots, which need a finished app, and the
    // orientation, left out on purpose when it is "any".
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    const fields = ["id", "name", "short_name", "description", "lang", "start_url", "scope"];
    for (const field of [...fields, "display", "theme_color", "background_color"]) {
      expect(manifest[field], field).toEqual(expect.stringMatching(/./));
    }
  });

  test("the description is there for readers that run no script", async ({ request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain(`<meta name="description" content="${APP.description}"`);
  });

  test("shortcuts open pages of the app", async ({ page }) => {
    const manifest = await (await page.request.get("/manifest.webmanifest")).json();
    for (const { url } of manifest.shortcuts ?? []) {
      await page.goto(url);
      await expect(heading(page)).not.toHaveText("Page not found");
    }
  });

  test("every PNG icon exists at its declared size", async ({ page }) => {
    await page.goto("/");
    const manifest = await (await page.request.get("/manifest.webmanifest")).json();
    const icons: { src: string; sizes: string; type: string }[] = manifest.icons.filter(
      (icon: { type: string }) => icon.type === "image/png",
    );
    expect(icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);

    const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
    for (const { src, sizes } of [...icons, { src: appleIcon ?? "", sizes: "180x180" }]) {
      const size = await page.evaluate(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return `${image.naturalWidth}x${image.naturalHeight}`;
      }, src);
      expect(size, src).toBe(sizes);
    }
  });
});

test.describe("offline", () => {
  test("the service worker leaves server addresses to the server", async ({ page }) => {
    await page.goto("/");
    await readyOffline(page);
    expect((await page.goto("/settings"))?.fromServiceWorker()).toBe(true);
    expect((await page.goto("/api/callback"))?.fromServiceWorker()).toBe(false);
  });

  test("the installed app starts offline, on any page, with its icons", async ({
    context,
    page,
  }) => {
    await page.goto("/does/not/exist");
    await readyOffline(page);

    await context.setOffline(true);
    await page.reload();
    await expect(heading(page)).toHaveText("Page not found");
    await expect(page.getByRole("banner").getByText("Offline")).toBeVisible();

    // This page's chunk was never requested before going offline.
    await page.goto("/settings");
    await expect(heading(page)).toHaveText("Settings");

    const statuses = await page.evaluate(async () => {
      const urls = ["/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/icon.svg"];
      return Promise.all(urls.map(async (url) => (await fetch(url)).status));
    });
    expect(statuses).toEqual([200, 200, 200, 200]);

    await context.setOffline(false);
    await expect(page.getByRole("banner").getByText("Offline")).toBeHidden();
  });
});

test.describe("update", () => {
  /** The tests follow the choice made in app.config.json. */
  const autoUpdate = (config.updates.registerType as string) === "autoUpdate";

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
});

test.describe("server", () => {
  test("the page is served with a policy that refuses other inline scripts", async ({
    page,
    problems,
  }) => {
    const response = await page.goto("/");
    const policy = response?.headers()["content-security-policy"];
    expect(policy).toMatch(/script-src 'self' 'sha256-[^']+';/);

    await page.evaluate(() => {
      const script = document.createElement("script");
      script.textContent = "document.body.dataset.injected = ''";
      document.body.append(script);
    });
    await expect(page.locator("body[data-injected]")).toHaveCount(0);
    await expect.poll(() => problems.length).toBeGreaterThan(0);
    problems.length = 0;
  });

  test("missing files are not answered with the page", async ({ request }) => {
    expect((await request.get("/assets/old-chunk.js")).status()).toBe(404);
    expect((await request.get("/api/unknown")).status()).toBe(404);
    // Sync has no server in production until the app brings its own.
    expect((await request.post("/api/sync", { data: {} })).status()).toBe(404);
    expect((await request.get("/any/page")).headers()["cache-control"]).toBe("no-cache");
  });
});

test.describe("share", () => {
  test("the app is shared with the device's own dialog", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.share = async (data) => {
        document.body.dataset.shared = data?.url;
      };
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Share the app" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-shared", /^http:\/\/localhost:\d+\/$/);
  });

  test("without one, the link is copied", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => {
      delete (Navigator.prototype as Partial<Navigator>).share;
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Share the app" }).click();
    await expect(page.getByText("Link copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      new URL("/", page.url()).href,
    );
  });
});
