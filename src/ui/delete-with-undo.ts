import { toast } from "@ui-sdk/react/toast";
import type { z } from "zod";
import type { Collection } from "../data/store";
import { focusRecord } from "../lib/focus";

/**
 * Deletes a record and shows a toast to undo it, or to say it failed. `label` names the record for
 * the user. Resolves to whether it was deleted, for the caller to move the focus.
 */
export async function deleteWithUndo<S extends z.ZodObject>(
  collection: Collection<S>,
  id: string,
  label: string,
): Promise<boolean> {
  try {
    const removed = await collection.remove(id);
    if (!removed) return false;
    toast(`Deleted “${label}”`, {
      duration: 8000,
      action: {
        label: "Undo",
        onAction: async () => {
          try {
            await collection.restore(removed);
            void focusRecord(id);
          } catch {
            toast.error(`“${label}” could not be restored.`);
          }
        },
      },
    });
    return true;
  } catch {
    toast.error(`“${label}” could not be deleted. Try again.`);
    return false;
  }
}
