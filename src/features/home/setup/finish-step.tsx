import { useState, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Download } from "lucide-react";
import { APP } from "../../../app";
import { download } from "../../../lib/download";
import { InstallSetting } from "../../../shell/install";
import { ButtonLink } from "../../../ui/button-link";
import { Checklist } from "../checklist";
import type { Steps } from "../steps";
import { Disclosure, stepLink } from "./form";
import { asset } from "../../../lib/asset";

function DownloadApp() {
  const [building, setBuilding] = useState(false);

  async function build() {
    setBuilding(true);
    try {
      const response = await fetch(asset("__setup/download"), { method: "POST" });
      if (!response.ok) throw new Error(await response.text());
      download(`${APP.id}.zip`, new Blob([await response.blob()], { type: "application/zip" }));
      toast.success(`${APP.id}.zip is in your downloads.`);
    } catch (error) {
      console.error(error);
      toast.error("The app could not be built. Run pnpm build to see why.");
    } finally {
      setBuilding(false);
    }
  }

  return (
    <Button onClick={() => void build()} disabled={building}>
      <Download aria-hidden="true" />
      {building ? "Building…" : "Build and download"}
    </Button>
  );
}

export function FinishStep({ back, steps, onDone }: FinishStepProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Action title="Install it on this device">
          <p className="text-sm text-muted">
            To see how it looks and opens. This copy only works while <code>pnpm dev</code> runs.
          </p>
          <InstallSetting />
        </Action>
        <Action title="Download it to put it online">
          <p className="text-sm text-muted">
            A .zip with the finished website and its server. A README inside says how to upload it.
          </p>
          <DownloadApp />
        </Action>
      </div>
      <Disclosure label="Next, in the code">
        <Checklist steps={steps} />
      </Disclosure>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
        <ButtonLink {...stepLink(back)}>Back</ButtonLink>
        <Button data-variant="solid" className="ms-auto" onClick={onDone}>
          Finish and open the app
        </Button>
      </div>
    </div>
  );
}

interface FinishStepProps {
  back: string;
  steps: Steps;
  onDone: () => void;
}

function Action({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}
