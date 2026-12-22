import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { APP } from "../../app";
import { InstallCard } from "../../shell/install";
import { PageHeader } from "../../ui/page-header";
import { ColorPicker } from "./color-picker";

/** A guide for whoever starts the app. Replace it with the app's own home page. */
const STEPS: {
  id: string;
  title: string;
  description: ReactNode;
  action?: ReactNode;
  /** Ticked on its own, until the developer says otherwise. */
  done?: boolean;
}[] = [
  {
    id: "name",
    title: "Name it",
    description: (
      <>
        Set the id, name, short name and description in <code>src/app.ts</code>, and the name in{" "}
        <code>package.json</code>.
      </>
    ),
    done: (APP.name as string) !== "PWA Boilerplate",
  },
  {
    id: "color",
    title: "Make it yours",
    description: (
      <>
        Pick a color with <code>pnpm dev</code> or <code>pnpm theme</code>, or draw your own{" "}
        <code>public/icon.svg</code> and run <code>pnpm icons</code>.
      </>
    ),
    action: import.meta.env.DEV && <ColorPicker />,
    done: (APP.hue as number) !== 164,
  },
  {
    id: "manifest",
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
    id: "offline",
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
    id: "data",
    title: "Describe your data",
    description: (
      <>
        Add your entities to <code>src/entities.ts</code> to get saving, export, import and optional
        sync.
      </>
    ),
  },
  {
    id: "pages",
    title: "Add your pages and replace this one",
    description: (
      <>
        Create them in <code>src/routes/</code>, list them in <code>src/shell/navigation.tsx</code>,
        and replace <code>src/features/home/home-page.tsx</code>.
      </>
    ),
  },
];

/** Kept out of the database, so it never reaches a backup or the sync. */
const STORAGE_KEY = `${APP.id}-steps`;

/** The steps ticked or unticked by hand, by id. */
function readTicks(): Record<string, unknown> {
  try {
    return { ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") };
  } catch {
    return {};
  }
}

export function HomePage() {
  const [ticks, setTicks] = useState(readTicks);
  const steps = STEPS.map((step) => {
    const tick = ticks[step.id];
    return { ...step, done: typeof tick === "boolean" ? tick : step.done === true };
  });

  function tick(id: string, done: boolean) {
    const next = { ...ticks, [id]: done };
    setTicks(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage is blocked or full: the tick lasts until the page is closed.
    }
  }

  return (
    <>
      <PageHeader title="Start a new app" />
      <div className="space-y-6">
        <div className="-mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-muted">
          <p>It already installs, works offline and updates itself. Six steps make it yours.</p>
          <p className="text-sm font-medium tabular-nums">
            {steps.filter(({ done }) => done).length} of {steps.length} done
          </p>
        </div>
        <InstallCard />
        <ol className="divide-y divide-line rounded-card border border-line bg-surface">
          {steps.map(({ id, title, description, action, done }, index) => (
            <li key={id} className="flex gap-4 p-4 sm:p-5">
              <div className="relative size-8 shrink-0">
                <input
                  type="checkbox"
                  id={`step-${id}`}
                  checked={done}
                  onChange={(event) => tick(id, event.target.checked)}
                  className="peer absolute -inset-1.5 z-10 size-11 cursor-pointer opacity-0"
                />
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center rounded-full border border-accent bg-accent-soft text-sm font-semibold text-accent tabular-nums peer-checked:bg-accent peer-checked:text-on-accent peer-hover:ring-4 peer-hover:ring-accent/20 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                >
                  {done ? <Check size={18} strokeWidth={3} /> : index + 1}
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className={done ? "font-semibold text-muted" : "font-semibold"}>
                  <label htmlFor={`step-${id}`} className="cursor-pointer">
                    {title}
                  </label>
                </h2>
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
