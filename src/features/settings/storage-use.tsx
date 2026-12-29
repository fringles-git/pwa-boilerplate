import { useEffect, useState } from "react";
import { APP } from "../../app";

const megabytes = new Intl.NumberFormat(APP.lang, {
  style: "unit",
  unit: "megabyte",
  maximumFractionDigits: 1,
});

/** Space used by the app, and whether the browser may clear it. Hidden if the browser won't say. */
export function StorageUse() {
  const [storage, setStorage] = useState<{ usage: number; persisted: boolean }>();

  useEffect(() => {
    async function read() {
      // Missing on an insecure origin, such as a phone opening the dev server by IP address.
      const [estimate, persisted] = await Promise.all([
        navigator.storage?.estimate?.(),
        navigator.storage?.persisted?.(),
      ]);
      if (estimate?.usage) setStorage({ usage: estimate.usage, persisted: persisted ?? false });
    }
    read().catch(() => {}); // Only informative: the page works without it.
  }, []);

  if (!storage) return null;
  return (
    <div>
      <p className="font-medium">Storage</p>
      <p className="text-sm text-muted">
        {`App and data use ${megabytes.format(storage.usage / 1_000_000)}. `}
        {storage.persisted
          ? "The browser keeps them until you erase them."
          : "The browser may clear them if this device runs low on space."}
      </p>
    </div>
  );
}
