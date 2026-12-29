import { lazy, Suspense } from "react"; // setup/
import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "../features/home/home-page";

const Setup = import.meta.env.DEV ? lazy(() => import("../../setup/setup")) : null; // setup/

export const Route = createFileRoute("/")({
  component: Setup ? WithSetup : HomePage, // setup/: only `HomePage` without it
});

// setup/: remove this function too.
function WithSetup() {
  return <Suspense>{Setup && <Setup page={<HomePage />} />}</Suspense>;
}
