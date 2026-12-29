import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { APP } from "../app";
import { sync } from "../db";
import { SyncStatus } from "../sync/sync-status";
import { Toaster } from "../ui/toaster";
import { Navigation } from "./navigation";
import { OfflineBadge } from "./offline-badge";
import { UpdateNotice } from "./update-notice";
import { asset } from "../lib/asset";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <div aria-hidden="true" className="title-bar z-20 bg-canvas" />
      <a
        href="#main"
        className="fixed top-2 start-2 z-50 -translate-y-20 rounded-control bg-accent px-4 py-3 font-medium text-on-accent focus:translate-y-0"
      >
        Skip to content
      </a>

      <header className="sticky top-(--title-bar) z-10 flex border-line bg-canvas pt-[env(safe-area-inset-top)] max-md:items-center max-md:justify-between max-md:border-b max-md:px-safe md:h-[calc(100dvh-var(--title-bar))] md:flex-col md:gap-6 md:overflow-y-auto md:border-e md:p-4 md:pl-[max(1rem,env(safe-area-inset-left))]">
        <Link
          to="/"
          className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-control font-semibold tracking-tight md:min-h-11 md:px-2"
        >
          <img src={asset("icon.svg")} alt="" width={28} height={28} />
          <span className="truncate" translate="no">
            {APP.name}
          </span>
        </Link>
        <Navigation />
        <OfflineBadge />
      </header>

      <div className="min-w-0">
        <UpdateNotice />
        {sync && <SyncStatus sync={sync} />}
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-3xl px-safe pt-6 pb-[calc(var(--bottom-bar)+3rem)] md:pt-10"
        >
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}
