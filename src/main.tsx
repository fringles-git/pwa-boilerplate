import "./lib/zod-csp";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { sync } from "./db";
import { followUserSwitch } from "./lib/account";
import { watchForUpdates } from "./lib/app-update";
import { focusHeading } from "./lib/focus";
import { watchForInstall } from "./lib/install";
import { followLaunches } from "./lib/launch";
import { ErrorPage, NotFoundPage } from "./shell/status-pages";
import { applyTheme, followThemeChange, useUiStore } from "./store/ui";
import "./styles.css";

const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  defaultErrorComponent: ErrorPage,
  defaultNotFoundComponent: NotFoundPage,
  scrollRestoration: true,
  defaultViewTransition: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// A new page is announced and reached by keyboard from its title, as after a full page load.
router.subscribe("onRendered", ({ fromLocation, pathChanged }) => {
  if (fromLocation && pathChanged) focusHeading();
});

applyTheme(useUiStore.getState().theme);
useUiStore.subscribe((state) => applyTheme(state.theme));
followThemeChange();

followUserSwitch();
sync?.start();
watchForInstall();
followLaunches((path) => router.history.push(path));
void watchForUpdates();

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing #root element");

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
