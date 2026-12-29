import { useState, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Download } from "lucide-react";
import { APP } from "../src/app";
import { download } from "../src/lib/download";
import { InstallSetting } from "../src/shell/install";
import { ButtonLink } from "../src/ui/button-link";
import { stepLink } from "./form";
import { asset } from "../src/lib/asset";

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

export function FinishStep({ back, onDone }: FinishStepProps) {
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
      <section className="space-y-3">
        <h2 className="font-semibold">Next, in the code</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm text-muted">
          <li>
            Describe your data in <code>src/entities.ts</code>: <Guide name="data" />
          </li>
          <li>
            Add your pages in <code>src/routes/</code>, and the main ones to{" "}
            <code>src/shell/navigation.tsx</code>
          </li>
          <li>
            Take screenshots for the install dialog: <Guide name="pwa" />
          </li>
          <li>
            Try it offline, then put it online: <Guide name="deploy" />
          </li>
        </ul>
      </section>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
        <ButtonLink {...stepLink(back)}>Back</ButtonLink>
        <Button data-variant="solid" className="ms-auto" onClick={onDone}>
          Finish and open the app
        </Button>
      </div>
    </div>
  );
}

/** Opens the file itself, which the development server serves as text. */
function Guide({ name }: { name: "data" | "pwa" | "deploy" }) {
  return (
    <a
      href={asset(`docs/${name}.md`)}
      target="_blank"
      className="font-medium text-accent underline hover:no-underline"
    >
      docs/{name}.md
    </a>
  );
}

interface FinishStepProps {
  back: string;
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
