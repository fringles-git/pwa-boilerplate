import { useEffect } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@ui-sdk/react/button";
import { House, RotateCw } from "lucide-react";
import { focusHeading } from "../lib/focus";
import { ButtonLink } from "../ui/button-link";
import { PageHeader } from "../ui/page-header";

export function NotFoundPage() {
  return (
    <section>
      <PageHeader title="Page not found" />
      <p className="mb-6 text-muted">This address does not match any page.</p>
      <ButtonLink to="/" variant="solid">
        <House aria-hidden="true" />
        Back to home
      </ButtonLink>
    </section>
  );
}

/** Shown in place of the page that failed. The navigation around it keeps working. */
export function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter();
  // A page can fail long after it opened, and take the focused element with it.
  useEffect(focusHeading, []);

  return (
    <section role="alert">
      <PageHeader title="Something went wrong" />
      <p className="mb-6 text-muted">
        Your data is safe on this device. Try again, or reload the app if it keeps happening.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button data-variant="solid" onClick={() => void router.invalidate()}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
        <Button onClick={() => window.location.reload()}>Reload the app</Button>
      </div>
      <details className="mt-6 text-sm text-muted">
        <summary className="w-fit cursor-pointer py-2 hover:text-ink">Technical details</summary>
        <p className="mt-1 font-mono wrap-anywhere">
          {error instanceof Error ? error.message : String(error)}
        </p>
      </details>
    </section>
  );
}
