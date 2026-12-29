// What the setup needs of the development server. Never part of a build.
import type { IncomingMessage } from "node:http";
import { json } from "node:stream/consumers";
import type { Plugin } from "vite-plus";
import type { Config } from "../scripts/app-config.ts";
import { packageApp } from "./package-app.ts";
import { saveConfig } from "../scripts/save-config.ts";

export const setup: Plugin = {
  name: "setup",
  apply: "serve",
  configureServer({ config: { root, base }, middlewares }) {
    const actions: Record<string, (request: IncomingMessage) => Promise<Buffer | string>> = {
      "/save": async (request) => {
        const { changes, icon } = (await json(request)) as {
          changes: Partial<Config>;
          icon?: string;
        };
        return (await saveConfig(changes, root, icon)) ? "restarting" : "";
      },
      "/download": () => packageApp(root),
    };
    middlewares.use(`${base}__setup`, (request, response, next) => {
      const action = actions[request.url ?? ""];
      // Other sites open in the browser can reach this server too.
      const allowed =
        request.method === "POST" && request.headers["sec-fetch-site"] === "same-origin";
      if (!action || !allowed) {
        next();
        return;
      }
      action(request).then(
        (body) => response.end(body),
        (error: Error) => {
          response.statusCode = 500;
          response.end(error.message);
        },
      );
    });
  },
};
