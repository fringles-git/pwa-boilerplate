import { expect, test as base, type Page } from "@playwright/test";

/** Every test fails on an uncaught error, a console error or a Content-Security-Policy violation. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ context }, use) => {
      const problems: string[] = [];
      await context.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
          console.error(`CSP: ${event.violatedDirective} ${event.blockedURI}`);
        });
      });
      context.on("weberror", (error) => problems.push(String(error.error())));
      context.on("console", (message) => {
        // Tests that go offline or make the server fail cause these on purpose.
        if (message.text().startsWith("Failed to load resource")) return;
        if (message.type() === "error") problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** The service worker takes control only once everything is precached. */
export const readyOffline = (page: Page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller !== null);

export const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** What Chrome itself holds against installing the page. */
export async function installErrors(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { url } = await cdp.send("Page.getAppManifest");
  expect(url).toContain("/manifest.webmanifest");
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  // Playwright's own windows are private.
  return installabilityErrors.map(({ errorId }) => errorId).filter((id) => id !== "in-incognito");
}
