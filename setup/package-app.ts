// Builds the app, and packs it with its server. The setup offers it as a download.
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { zip } from "./zip.ts";

const README = `Your app, built and ready to put online. Installing it from there needs HTTPS.

On a host that runs Node.js 24.11 or newer: upload everything. The start command is "npm start",
and PORT sets the port. There is nothing to install. If it asks for a file to start instead, give
it server/start.js.

On a host for static files: upload what is inside dist/, and have unknown addresses answer with
index.html.

To try it here: run "npm start" in this folder, then open http://localhost:3000.
`;

export async function packageApp(root: string): Promise<Buffer> {
  await promisify(execFile)(
    process.execPath,
    [join(root, "node_modules/vite-plus/bin/vp"), "build"],
    // The development server that runs this has its own.
    { cwd: root, env: { ...process.env, NODE_ENV: "production" } },
  );
  const { name, version, engines } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const built = readdirSync(join(root, "dist"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1));
  const server = ["start.js", "index.ts", "csp.ts", "node.ts"].map((file) => join("server", file));

  return zip({
    "README.txt": README,
    "package.json": JSON.stringify(
      {
        name,
        version,
        private: true,
        type: "module",
        engines,
        scripts: { start: "node server/index.ts" },
      },
      null,
      2,
    ),
    ...Object.fromEntries(
      [...built, ...server].map((file) => [
        file.replaceAll("\\", "/"),
        readFileSync(join(root, file)),
      ]),
    ),
  });
}
