import type { ReactNode } from "react";

/** A strip above the page, for what concerns the whole app. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="border-b border-line bg-accent-soft">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-safe py-2 text-sm font-medium">
        <div className="min-w-0 flex-1 basis-48">{children}</div>
        {action}
      </div>
    </div>
  );
}
