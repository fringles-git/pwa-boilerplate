import type { ReactNode } from "react";
import { InstallCard } from "../../shell/install";
import { PageHeader } from "../../ui/page-header";

/** A guide for whoever starts the app. Replace it with the app's own home page. */
const STEPS: { title: string; description: ReactNode }[] = [
  {
    title: "Name it",
    description: (
      <>
        Set the id, names and description in <code>src/app.ts</code>, and the name in{" "}
        <code>package.json</code>.
      </>
    ),
  },
  {
    title: "Make it yours",
    description: (
      <>
        Change the colors in <code>src/styles.css</code> and <code>src/app.ts</code>. Replace{" "}
        <code>public/icon.svg</code>, then run <code>pnpm icons</code>.
      </>
    ),
  },
  {
    title: "Describe your data",
    description: (
      <>
        Add your entities to <code>src/entities.ts</code>. Saving, export, import and sync then work
        for them.
      </>
    ),
  },
  {
    title: "Add your pages",
    description: (
      <>
        Create a file per address in <code>src/routes/</code>, and list the main ones in{" "}
        <code>src/shell/navigation.tsx</code>.
      </>
    ),
  },
  {
    title: "Replace this page",
    description: (
      <>
        It is in <code>src/features/home/home-page.tsx</code>. The README has the details of each
        step.
      </>
    ),
  },
];

export function HomePage() {
  return (
    <>
      <PageHeader title="Start a new app" />
      <div className="space-y-6">
        <InstallCard />
        <ol className="divide-y divide-line rounded-card border border-line bg-surface">
          {STEPS.map(({ title, description }, index) => (
            <li key={title} className="flex gap-4 p-4 sm:p-5">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent tabular-nums"
              >
                {index + 1}
              </span>
              <div className="min-w-0 space-y-1">
                <h2 className="font-semibold">{title}</h2>
                <p className="text-sm text-pretty text-muted wrap-anywhere">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
