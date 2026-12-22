import { CloudOff } from "lucide-react";
import { useOnline } from "../lib/online";

/** Says when the device is offline. The live region is always there, so a change is read out. */
export function OfflineBadge() {
  const online = useOnline();
  return (
    <div role="status" className="shrink-0 md:mt-auto">
      {!online && (
        <p className="flex items-center gap-2 rounded-full bg-warning-soft px-3 py-1.5 text-sm font-medium">
          <CloudOff aria-hidden="true" size={16} />
          Offline
          <span className="sr-only">. Your changes are saved on this device.</span>
        </p>
      )}
    </div>
  );
}
