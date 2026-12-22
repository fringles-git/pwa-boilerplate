import { fileURLToPath } from "node:url";
import { mergeConfig, type Plugin } from "vite-plus";
import appConfig from "../vite.config";

/** The app's own data and home page make way for those of the tests. */
const REPLACED = {
  "/src/entities.ts": "./fixture/entities.ts",
  "/src/features/home/home-page.tsx": "./fixture/home-page.tsx",
};

const fixture: Plugin = {
  name: "fixture",
  enforce: "pre",
  load(id) {
    for (const [file, replacement] of Object.entries(REPLACED)) {
      if (!id.endsWith(file)) continue;
      const path = fileURLToPath(new URL(replacement, import.meta.url)).replaceAll("\\", "/");
      return `export * from ${JSON.stringify(path)};`;
    }
    return null;
  },
};

/** Gives the tests ui-sdk's agent bridge, which must share the app's copy of ui-sdk. */
const agentBridge: Plugin = {
  name: "agent-bridge",
  transform(code, id) {
    if (!id.endsWith("/src/main.tsx")) return null;
    return `${code}
import { createAgent } from "@ui-sdk/react/agent";
window.approveAgent = false;
window.agent = createAgent({ allow: (step) => !step.confirm || window.approveAgent });`;
  },
};

/** The app as in production, plus records and the bridge. e2e/serve.ts turns sync on. */
export default mergeConfig(appConfig, {
  build: { outDir: "dist-e2e" },
  plugins: [fixture, agentBridge],
});
