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
        Set the id, name, short name and description in <code>src/app.ts</code>, and the name in{" "}
        <code>package.json</code>.
      </>
    ),
  },
  {
    title: "Make it yours",
    description: (
      <>
        Pick a color with <code>pnpm dev</code> or <code>pnpm theme</code>, or draw your own{" "}
        <code>public/icon.svg</code> and run <code>pnpm icons</code>.
      </>
    ),
    action: import.meta.env.DEV && <ColorPicker />,
  },
  {
    title: "Configure the manifest",
    description: (
      <>
        Choose how the installed app opens in <code>vite.config.ts</code>: <code>display</code>,{" "}
        <code>orientation</code>, <code>start_url</code>, <code>scope</code> and{" "}
        <code>categories</code>.
      </>
    ),
  },
  {
    title: "Choose your offline strategy",
    description: (
      <>
        Set when updates apply, what is cached and what stays online in <code>vite.config.ts</code>:{" "}
        <code>registerType</code>, <code>globPatterns</code> and{" "}
        <code>navigateFallbackDenylist</code>.
      </>
    ),
  },
  {
    title: "Describe your data",
    description: (
      <>
        Add your entities to <code>src/entities.ts</code> to get saving, export, import and optional
        sync.
      </>
    ),
  },
  {
    title: "Add your pages and replace this one",
    description: (
      <>
        Create them in <code>src/routes/</code>, list them in <code>src/shell/navigation.tsx</code>,
        and replace <code>src/features/home/home-page.tsx</code>.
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
          It already installs, works offline and updates itself. Six steps make it yours, with the
          details in the README.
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
