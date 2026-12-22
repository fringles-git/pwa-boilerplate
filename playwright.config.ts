import { defineConfig, devices } from "@playwright/test";
import { APP_PORT, SYNC_PORT } from "./e2e/ports";

/** These need the build with sync on. See e2e/serve.ts. */
const SYNC_TESTS = /(sync|agent)\.spec\.ts/;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "app",
      testIgnore: SYNC_TESTS,
      use: { baseURL: `http://localhost:${APP_PORT}` },
    },
    {
      name: "sync",
      testMatch: SYNC_TESTS,
      use: { baseURL: `http://localhost:${SYNC_PORT}` },
    },
  ],
  // The production server, so the tests also cover its headers and its Content-Security-Policy.
  webServer: {
    command: "node e2e/serve.ts",
    url: `http://localhost:${SYNC_PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
