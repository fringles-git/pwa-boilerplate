import { HeadContent, Outlet, createRootRoute } from "@tanstack/react-router";
import { APP } from "../app";
import { pageTitle } from "../lib/title";
import { AppShell } from "../shell/app-shell";

export const Route = createRootRoute({
  head: () => ({
    meta: [...pageTitle().meta, { name: "description", content: APP.description }],
  }),
  component: () => (
    <>
      <HeadContent />
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  ),
});
