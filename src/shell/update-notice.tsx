import { Button } from "@ui-sdk/react/button";
import { RotateCw } from "lucide-react";
import { applyUpdate, updateReady } from "../lib/app-update";
import { useExternalValue } from "../lib/external-value";
import { Notice } from "./notice";

/** Offers to reload once a new version of the app is ready. */
export function UpdateNotice() {
  const ready = useExternalValue(updateReady);
  return (
    <div role="status">
      {ready && (
        <Notice
          action={
            <Button onClick={() => void applyUpdate()}>
              <RotateCw aria-hidden="true" />
              Reload
            </Button>
          }
        >
          <p>A new version is available</p>
        </Notice>
      )}
    </div>
  );
}
