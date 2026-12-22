import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "../features/settings/settings-page";
import { pageTitle } from "../lib/title";

export const Route = createFileRoute("/settings")({
  head: () => pageTitle("Settings"),
  component: SettingsPage,
});
