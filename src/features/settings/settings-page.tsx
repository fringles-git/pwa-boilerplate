import type { ReactNode } from "react";
import { APP } from "../../app";
import { entities } from "../../db";
import { InstallSetting } from "../../shell/install";
import { PageHeader } from "../../ui/page-header";
import { DataSettings } from "./data-settings";
import { ThemePicker } from "./theme-picker";

/** Settings every app needs. Add a section here once the app has something to set in it. */
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-8">
        <Section id="appearance" title="Appearance">
          <ThemePicker />
        </Section>
        {Object.keys(entities).length > 0 && (
          <Section id="data" title="Data">
            <DataSettings />
          </Section>
        )}
        <Section id="install" title="Install">
          <InstallSetting />
        </Section>
        <Section id="about" title="About">
          <p>
            <span translate="no">{APP.name}</span>{" "}
            <span className="text-muted tabular-nums">{__APP_VERSION__}</span>
          </p>
          <p className="text-sm text-muted">
            Updates download in the background. Reload when the app offers it to use the new
            version.
          </p>
        </Section>
      </div>
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="space-y-5 rounded-card border border-line bg-surface p-4 sm:p-5">
        {children}
      </div>
    </section>
  );
}
