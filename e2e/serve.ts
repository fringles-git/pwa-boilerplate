// Builds and serves the versions of the app that the tests use, and the development server of a
// copy of the project, side by side to save time.
import { execSync, spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APP_PORT, BASE_PORT, RECORDS_PORT, SETUP_PORT } from "./ports.ts";

const VERSIONS: { build: string; env: Record<string, string> }[] = [
  { build: "vp build", env: { PORT: `${APP_PORT}` } },
  {
    // In a folder of its domain. The lock is for builds that write to the same place.
    build: "vp build --outDir dist-base --bypass-lock",
    env: { PORT: `${BASE_PORT}`, DIST: "dist-base", APP_BASE: "/app/" },
  },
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

const run = (command: string, env: Record<string, string>, cwd = process.cwd()) =>
  spawn(command, { shell: true, stdio: "inherit", cwd, env: { ...process.env, ...env } });

const answer = async (port: number | string, path = "/") => {
  while (!(await fetch(`http://localhost:${port}${path}`).catch(() => null))?.ok) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

async function serveSetup() {
  const copy = join(tmpdir(), "pwa-boilerplate-e2e-setup");
  rmSync(copy, { recursive: true, force: true });
  const files = execSync("git ls-files -z --cached --others --exclude-standard", {
    encoding: "utf8",
  });
  for (const file of files.split("\0")) {
    if (file && existsSync(file)) cpSync(file, join(copy, file));
  }
  const install = "pnpm install --frozen-lockfile --prefer-offline";
  const [code] = await once(run(install, {}, copy), "exit");
  if (code !== 0) process.exit(1);
  run(`pnpm dev --port ${SETUP_PORT} --strictPort`, {}, copy).on("exit", () => process.exit(1));
  await answer(SETUP_PORT);
}

const setupServed = serveSetup();
await Promise.all(
  VERSIONS.map(async ({ build, env }) => {
    const [code] = await once(run(build, env), "exit");
    if (code !== 0) process.exit(1);
  }),
);
await setupServed;
for (const { env } of VERSIONS) {
  run("node server/index.ts", env).on("exit", () => process.exit(1));
  // One after the other: Playwright starts the tests once the last one answers.
  await answer(env.PORT!, env.APP_BASE);
}
