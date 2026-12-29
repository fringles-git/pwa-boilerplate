import { defineConfig, devices } from "@playwright/test";
import { APP_PORT, RECORDS_PORT, SETUP_PORT } from "./e2e/ports";

/** These need records, so they use the build with the entity and page of e2e/fixture/, and sync. */
const RECORD_TESTS = /(records|data|sync|agent)\.spec\.ts/;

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
      testIgnore: [RECORD_TESTS, /setup\.spec\.ts/],
      use: { baseURL: `http://localhost:${APP_PORT}` },
    },
    {
      name: "records",
      testMatch: RECORD_TESTS,
      use: { baseURL: `http://localhost:${RECORDS_PORT}` },
    },
    {
      name: "setup",
      testMatch: /setup\.spec\.ts/,
      use: { baseURL: `http://localhost:${SETUP_PORT}` },
    },
  ],
  // The production server, so the tests also cover its headers and its Content-Security-Policy.
  webServer: {
    command: "node e2e/serve.ts",
    url: `http://localhost:${RECORDS_PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
