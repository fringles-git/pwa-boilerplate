import { Link, type LinkProps } from "@tanstack/react-router";
import { House, NotebookText, Settings, type LucideIcon } from "lucide-react";

interface NavItem {
  to: LinkProps["to"];
  label: string;
  icon: LucideIcon;
  /** Only current on this exact address, not on the pages under it. */
  exact?: boolean;
}

/** The app's main pages. Keep it to five, so they fit in the bar on a small screen. */
const ITEMS: NavItem[] = [
  { to: "/", label: "Home", icon: House, exact: true },
  { to: "/notes", label: "Notes", icon: NotebookText }, // example
  { to: "/settings", label: "Settings", icon: Settings },
];

/** A bar at the bottom of small screens, a column at the side of larger ones. */
export function Navigation() {
  return (
    <nav
      aria-label="Main"
      className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:h-(--bottom-bar) max-md:border-t max-md:border-line max-md:bg-surface max-md:px-safe max-md:pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex h-full max-md:mx-auto max-md:max-w-md md:flex-col md:gap-1">
        {ITEMS.map(({ to, label, icon: Icon, exact }) => (
          <li key={label} className="max-md:flex-1">
            <Link
              to={to}
              activeOptions={{ exact, includeSearch: false }}
              className="group flex items-center rounded-control font-medium text-muted hover:text-ink aria-[current=page]:text-accent max-md:h-full max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:text-xs max-md:-outline-offset-4 md:min-h-11 md:gap-3 md:px-3 md:hover:bg-raised md:aria-[current=page]:bg-accent-soft"
            >
              <span className="grid place-items-center rounded-full max-md:h-7 max-md:w-14 max-md:group-hover:bg-raised max-md:group-aria-[current=page]:bg-accent-soft">
                <Icon aria-hidden="true" size={20} />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
