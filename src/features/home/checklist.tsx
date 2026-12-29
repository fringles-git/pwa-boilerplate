import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { Steps } from "./steps";

/** What is left to do in the code. */
const TASKS: { id: string; title: string; description: ReactNode }[] = [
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
    title: "Add your pages",
    description: (
      <>
        Create them in <code>src/routes/</code>, and list the main ones in{" "}
        <code>src/shell/navigation.tsx</code>.
      </>
    ),
  },
  {
    id: "check",
    title: "Check that it installs",
    description: (
      <>
        Run <code>pnpm verify</code>, then <code>pnpm start</code>, and look for warnings in
        DevTools, under Application &gt; Manifest.
      </>
    ),
  },
  {
    id: "deploy",
    title: "Replace this page and deploy",
    description: (
      <>
        Replace <code>src/features/home/home-page.tsx</code>, take pictures for the install dialog
        with <code>pnpm screenshots</code>, then run <code>pnpm build</code> and{" "}
        <code>pnpm start</code> on a host with HTTPS, which installing needs.
      </>
    ),
  },
];

export function Checklist({ steps }: { steps: Steps }) {
  return (
    <ul className="divide-y divide-line rounded-card border border-line bg-surface">
      {TASKS.map(({ id, title, description }) => {
        const done = steps.isDone(id);
        return (
          <li key={id} className="flex gap-4 p-4 sm:p-5">
            <div className="relative size-6 shrink-0">
              <input
                type="checkbox"
                id={`step-${id}`}
                checked={done}
                onChange={(event) => steps.tick(id, event.target.checked)}
                className="peer absolute -inset-2.5 z-10 size-11 cursor-pointer opacity-0"
              />
              <span
                aria-hidden="true"
                className="grid size-6 place-items-center rounded-md border border-control bg-surface text-on-accent peer-checked:border-accent peer-checked:bg-accent peer-hover:ring-4 peer-hover:ring-accent/20 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
              >
                {done && <Check size={16} strokeWidth={3} />}
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className={done ? "font-semibold text-muted" : "font-semibold"}>
                <label htmlFor={`step-${id}`} className="cursor-pointer">
                  {title}
                </label>
              </h2>
              <p className="text-sm text-pretty text-muted wrap-anywhere">{description}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
