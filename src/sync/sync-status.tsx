import { Button } from "@ui-sdk/react/button";
import { useLiveQuery } from "dexie-react-hooks";
import { RotateCw } from "lucide-react";
import { Notice } from "../shell/notice";
import type { createSync } from "./sync";

type Sync = ReturnType<typeof createSync>;
type Rejected = Awaited<ReturnType<Sync["rejected"]>>[number];

const changes = (count: number) => `${count} change${count === 1 ? "" : "s"}`;

/** Names a record by its first text field, whatever the entity. */
function label({ record, recordId }: Rejected): string {
  const text = Object.entries(record ?? {}).find(
    ([key, value]) => key !== "id" && typeof value === "string" && value,
  );
  return text ? `“${String(text[1])}”` : recordId;
}

function RejectedChanges({ sync }: { sync: Sync }) {
  const rejected = useLiveQuery(() => sync.rejected(), [sync]);
  return (
    <details className="font-normal">
      <summary className="w-fit cursor-pointer py-1">Show details</summary>
      <ul className="max-h-40 space-y-1 overflow-y-auto">
        {rejected?.map((entry) => (
          <li key={`${entry.entity}/${entry.recordId}`} className="wrap-anywhere">
            {entry.op === "delete" && "Delete "}
            {label(entry)} <span className="text-muted">({entry.entity})</span>: {entry.lastError}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Tells the user what has reached the server, for every entity of the app. */
export function SyncStatus({ sync }: { sync: Sync }) {
  const status = useLiveQuery(() => sync.status(), [sync]);

  return (
    <>
      <div role="alert">
        {status?.unauthorized && (
          // Once the app has a sign-in page, link to it here. See docs/sync.md.
          <Notice
            action={
              <Button onClick={() => void sync.resume()}>
                <RotateCw aria-hidden="true" />
                Try again
              </Button>
            }
          >
            <p>Sign in again to sync your changes</p>
          </Notice>
        )}
        {status && status.rejected > 0 && (
          <Notice
            action={
              <Button onClick={() => void sync.retryRejected()}>
                <RotateCw aria-hidden="true" />
                Retry
              </Button>
            }
          >
            <p>{changes(status.rejected)} could not be synced</p>
            <RejectedChanges sync={sync} />
          </Notice>
        )}
      </div>
      <p
        role="status"
        className="mx-auto min-h-6 max-w-3xl px-safe pt-1 text-right text-sm text-muted"
      >
        {status &&
          (status.pending > 0
            ? `${changes(status.pending)} waiting to sync`
            : status.rejected === 0 && "All changes synced")}
      </p>
    </>
  );
}
