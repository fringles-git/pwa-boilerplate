import { lazy, Suspense } from "react";
import { InstallCard } from "../../shell/install";
import { PageHeader } from "../../ui/page-header";
import { Checklist } from "./checklist";
import { useSteps } from "./steps";

/** Screens that save app.config.json, in development. Left out of the build. */
const Setup = import.meta.env.DEV ? lazy(() => import("./setup/setup")) : null;

/** A guide for whoever starts the app. Replace it with the app's own home page. */
export function HomePage() {
  const steps = useSteps();
  if (Setup) {
    return (
      <Suspense>
        <Setup steps={steps} />
      </Suspense>
    );
  }
  return (
    <>
      <PageHeader title="Start a new app" />
      <div className="space-y-6">
        <p className="-mt-4 text-muted">
          Run <code>pnpm dev</code> to set the name, icon, window and updates from this page.
        </p>
        <InstallCard />
        <Checklist steps={steps} />
      </div>
    </>
  );
}
