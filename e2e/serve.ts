// Builds and serves both versions of the app that the tests use, side by side to save time.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { APP_PORT, RECORDS_PORT } from "./ports.ts";

const VERSIONS: { build: string; env: Record<string, string> }[] = [
  { build: "vp build", env: { PORT: `${APP_PORT}` } },
  {
    // With records to test, sync on, and a server that answers it. See e2e/vite.config.ts.
    build: "vp build --config e2e/vite.config.ts",
    env: {
      PORT: `${RECORDS_PORT}`,
      DIST: "dist-e2e",
      SYNC_STUB: "1",
      VITE_SYNC_URL: "/api/sync",
    },
  },
];

const run = (command: string, env: Record<string, string>) =>
  spawn(command, { shell: true, stdio: "inherit", env: { ...process.env, ...env } });

await Promise.all(
  VERSIONS.map(async ({ build, env }) => {
    const [code] = await once(run(build, env), "exit");
    if (code !== 0) process.exit(1);
  }),
);
for (const { env } of VERSIONS) {
  run("node server/index.ts", env).on("exit", () => process.exit(1));
  // One after the other: Playwright starts the tests once the last one answers.
  while (!(await fetch(`http://localhost:${env.PORT}`).catch(() => null))?.ok) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
