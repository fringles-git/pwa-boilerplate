import { lazy, Suspense } from "react";
import { useSearch } from "@tanstack/react-router";
import { APP } from "../../app";
import { InstallCard } from "../../shell/install";
import { ButtonLink } from "../../ui/button-link";
import { PageHeader } from "../../ui/page-header";
import { useSteps } from "./steps";
import { asset } from "../../lib/asset";

/** Screens that set the app up, in development. Left out of the build. */
const Setup = import.meta.env.DEV ? lazy(() => import("./setup/setup")) : null;

/** The app's first page, for you to replace. In development, the setup comes before it. */
export function HomePage() {
  const steps = useSteps();
  const { step } = useSearch({ strict: false }) as { step?: string };
  if (Setup && (step || !steps.isDone("finish"))) {
    return (
      <Suspense>
        <Setup steps={steps} />
      </Suspense>
    );
  }
  return (
    <>
      <img src={asset("icon.svg")} alt="" width={72} height={72} className="mb-5" />
      <PageHeader title={APP.name} />
      <div className="space-y-6">
        <p className="-mt-4 text-muted">{APP.description}</p>
        <InstallCard />
        {import.meta.env.DEV && (
          <section className="space-y-3 rounded-card border border-dashed border-control p-5">
            <h2 className="font-semibold">Your app starts here</h2>
            <p className="text-sm text-muted">
              Edit <code>src/features/home/home-page.tsx</code> to replace this page. Only you see
              this box: it is not in the build.
            </p>
            <ButtonLink to="/" search={{ step: "name" } as object}>
              Change the setup
            </ButtonLink>
          </section>
        )}
      </div>
    </>
  );
}
