import { Button } from "@ui-sdk/react/button";
import { Download, Share, X } from "lucide-react";
import { APP } from "../app";
import { useExternalValue } from "../lib/external-value";
import { install, installState } from "../lib/install";
import { useUiStore } from "../store/ui";

function InstallAction() {
  const state = useExternalValue(installState);
  if (state === "ios") {
    return (
      <p className="flex items-start gap-2 text-sm">
        <Share aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-accent" />
        <span>
          Open the Share menu of your browser, then choose <strong>Add to Home Screen</strong>.
        </span>
      </p>
    );
  }
  return (
    <Button data-variant="solid" onClick={() => void install()}>
      <Download aria-hidden="true" />
      Install app
    </Button>
  );
}

/** An invitation on the home page. Closing it is final: the settings keep the offer. */
export function InstallCard() {
  const state = useExternalValue(installState);
  const dismissed = useUiStore((ui) => ui.installDismissed);
  const dismiss = useUiStore((ui) => ui.dismissInstall);
  if (dismissed || (state !== "prompt" && state !== "ios")) return null;

  return (
    <section
      aria-labelledby="install-title"
      className="relative space-y-3 rounded-card border border-line bg-surface p-5 pr-14"
    >
      <h2 id="install-title" className="font-semibold">
        Install {APP.name}
      </h2>
      <p className="text-sm text-muted">Open it from your home screen, in its own window.</p>
      <InstallAction />
      <Button
        data-variant="quiet"
        aria-label="Dismiss install invitation"
        onClick={dismiss}
        className="absolute! top-2 right-2"
      >
        <X aria-hidden="true" />
      </Button>
    </section>
  );
}

/** The same offer in the settings, for as long as the app is not installed. */
export function InstallSetting() {
  const state = useExternalValue(installState);
  if (state === "installed") return <p className="text-sm text-muted">The app is installed.</p>;
  if (state === "none") {
    return (
      <p className="text-sm text-muted">
        If your browser can install this app, the option is in its menu.
      </p>
    );
  }
  return <InstallAction />;
}
