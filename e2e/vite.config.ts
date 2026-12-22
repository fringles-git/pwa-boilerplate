import { mergeConfig, type Plugin } from "vite-plus";
import appConfig from "../vite.config";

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

/** The app as in production, plus the bridge. e2e/serve.ts turns sync on. */
export default mergeConfig(appConfig, {
  build: { outDir: "dist-e2e" },
  plugins: [agentBridge],
});
