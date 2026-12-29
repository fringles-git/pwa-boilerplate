// Builds and serves the versions of the app that the tests use, and copies of the project with
// other settings, side by side to save time.
import { execSync, spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APP_PORT, BASE_PORT, RECORDS_PORT, SETUP_PORT } from "./ports.ts";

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

const run = (command: string, env: Record<string, string>, cwd = process.cwd()) =>
  spawn(command, { shell: true, stdio: "inherit", cwd, env: { ...process.env, ...env } });

const answer = async (port: number | string, path = "/") => {
  while (!(await fetch(`http://localhost:${port}${path}`).catch(() => null))?.ok) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

/** Copies the project, to change its files. */
async function copyProject(name: string): Promise<string> {
  const copy = join(tmpdir(), `pwa-boilerplate-e2e-${name}`);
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
  return copy;
}

async function serveSetup() {
  if (!existsSync("setup")) return;
  const copy = await copyProject("setup");
  run(`pnpm dev --port ${SETUP_PORT} --strictPort`, {}, copy).on("exit", () => process.exit(1));
  await answer(SETUP_PORT);
}

/** With what app.config.json leaves out by default. See e2e/base.spec.ts. */
async function serveBase() {
  const copy = await copyProject("base");
  const file = join(copy, "app.config.json");
  const config = JSON.parse(readFileSync(file, "utf8"));
  config.lang = "ar";
  config.site.base = "/app/";
  config.updates.remote = [{ url: `http://localhost:${RECORDS_PORT}/icon`, strategy: "refresh" }];
  writeFileSync(file, JSON.stringify(config));
  writeFileSync(
    join(copy, "public/worker-extension.js"),
    'self.addEventListener("message", (event) => event.data === "ping" && event.source.postMessage("pong"));',
  );
  const [code] = await once(run("pnpm build", {}, copy), "exit");
  if (code !== 0) process.exit(1);
  // As hosts that load the file themselves do.
  run(`node -e "require('./server/start.js')"`, { PORT: `${BASE_PORT}` }, copy).on("exit", () =>
    process.exit(1),
  );
  await answer(BASE_PORT, "/app/");
}

const copiesServed = Promise.all([serveSetup(), serveBase()]);
await Promise.all(
  VERSIONS.map(async ({ build, env }) => {
    const [code] = await once(run(build, env), "exit");
    if (code !== 0) process.exit(1);
  }),
);
await copiesServed;
for (const { env } of VERSIONS) {
  run("node server/index.ts", env).on("exit", () => process.exit(1));
  // One after the other: Playwright starts the tests once the last one answers.
  await answer(env.PORT!);
}
