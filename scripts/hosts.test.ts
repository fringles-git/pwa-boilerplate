import { expect, test } from "vite-plus/test";
import { HOSTS } from "./app-config.ts";
import { hostFiles } from "./hosts.ts";

const build = {
  html: "<html>",
  policy: "default-src 'self'",
  base: "/app/",
  serverPaths: ["/api/"],
};

test("every static host that takes headers sends the policy", () => {
  for (const host of HOSTS) {
    const files = JSON.stringify(hostFiles(host, build));
    expect(files.includes(build.policy), host).toBe(!["node", "github"].includes(host));
  }
});

test("addresses that are not files open the app", () => {
  expect(hostFiles("netlify", build)["_redirects"]).toBe("/app/* /app/index.html 200\n");
  expect(hostFiles("github", build)["404.html"]).toBe(build.html);
  const azure = JSON.parse(hostFiles("azure", build)["staticwebapp.config.json"]!);
  expect(azure.navigationFallback.exclude).toContain("/api/*");
});
