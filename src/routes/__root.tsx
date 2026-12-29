import { HeadContent, Outlet, createRootRoute } from "@tanstack/react-router";
import { pageTitle } from "../lib/title";
import { AppShell } from "../shell/app-shell";

export const Route = createRootRoute({
  head: () => pageTitle(),
  component: () => (
    <>
      <HeadContent />
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  ),
});
