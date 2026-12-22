// Lets the start page save app.config.json in development. Never part of a build.
import { Readable } from "node:stream";
import type { Plugin } from "vite-plus";
import type { Config } from "./app-config.ts";
import { saveConfig } from "./save-config.ts";

export const setup: Plugin = {
  name: "setup",
  apply: "serve",
  configureServer({ config: { root }, middlewares }) {
    middlewares.use("/__setup", (request, response, next) => {
      // Other sites open in the browser can reach this server too.
      if (request.method !== "POST" || request.headers["sec-fetch-site"] !== "same-origin") {
        next();
        return;
      }
      const save = async () => {
        const body = new Response(Readable.toWeb(request) as BodyInit);
        const { changes, icon } = (await body.json()) as {
          changes: Partial<Config>;
          icon?: string;
        };
        await saveConfig(changes, root, icon);
      };
      save().then(
        () => response.end(),
        (error: Error) => {
          response.statusCode = 500;
          response.end(error.message);
        },
      );
    });
  },
};
