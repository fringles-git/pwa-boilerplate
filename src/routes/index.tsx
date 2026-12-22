import { createFileRoute } from "@tanstack/react-router";
import { InstallCard } from "../shell/install";
import { PageHeader } from "../ui/page-header";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <>
      <PageHeader title="Welcome" />
      <div className="space-y-6">
        <p className="max-w-prose text-muted">
          A starter for installable apps that work offline. Edit <code>src/routes/index.tsx</code>{" "}
          to replace this page.
        </p>
        <InstallCard />
      </div>
    </>
  );
}
