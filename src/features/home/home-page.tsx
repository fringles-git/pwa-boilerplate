import { APP } from "../../app";
import { asset } from "../../lib/asset";
import { InstallCard } from "../../shell/install";
import { PageHeader } from "../../ui/page-header";

/** The app's first page, for you to replace. */
export function HomePage() {
  return (
    <>
      <img src={asset("icon.svg")} alt="" width={72} height={72} className="mb-5" />
      <PageHeader title={APP.name} />
      <div className="space-y-6">
        <p className="-mt-4 text-muted">{APP.description}</p>
        <InstallCard />
      </div>
    </>
  );
}
