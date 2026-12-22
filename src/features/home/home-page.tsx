import type { ReactNode } from "react";
import { InstallCard } from "../../shell/install";
import { PageHeader } from "../../ui/page-header";
import { ColorPicker } from "./color-picker";

/** A guide for whoever starts the app. Replace it with the app's own home page. */
const STEPS: { title: string; description: ReactNode; action?: ReactNode }[] = [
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
        Pick a color in development, or run <code>pnpm theme</code>. It sets the whole app, its
        manifest and its icons. For an icon of your own, replace <code>public/icon.svg</code>, then
        run <code>pnpm icons</code>.
      </>
    ),
    action: import.meta.env.DEV && <ColorPicker />,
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
        <p className="-mt-4 text-muted">
          It already installs, works offline and updates itself. Five steps make it yours.
        </p>
        <InstallCard />
        <ol className="divide-y divide-line rounded-card border border-line bg-surface">
          {STEPS.map(({ title, description, action }, index) => (
            <li key={title} className="flex gap-4 p-4 sm:p-5">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent tabular-nums"
              >
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="font-semibold">{title}</h2>
                <p className="text-sm text-pretty text-muted wrap-anywhere">{description}</p>
                {action}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
