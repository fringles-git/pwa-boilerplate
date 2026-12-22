import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "../lib/title";
import { NotFoundPage } from "../shell/status-pages";

/** Catches every unknown URL. */
export const Route = createFileRoute("/$")({
  head: () => pageTitle("Page not found"),
  component: NotFoundPage,
});
