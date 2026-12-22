import { useState } from "react";
import { APP } from "../../app";

/** Kept out of the database, so it never reaches a backup or the sync. */
const storageKey = (appId: string) => `${appId}-steps`;

function read(): Record<string, unknown> {
  try {
    return { ...JSON.parse(localStorage.getItem(storageKey(APP.id)) ?? "{}") };
  } catch {
    return {};
  }
}

/** The steps that are done, remembered on this device. */
export function useSteps() {
  const [ticks, setTicks] = useState(read);
  return {
    isDone(id: string): boolean {
      const tick = ticks[id];
      return typeof tick === "boolean" ? tick : id === "name" && APP.name !== "PWA Boilerplate";
    },
    /** Under the new id when the app's just changed, for the page to find after it reloads. */
    tick(id: string, done: boolean, appId = APP.id) {
      const next = { ...ticks, [id]: done };
      setTicks(next);
      try {
        localStorage.setItem(storageKey(appId), JSON.stringify(next));
      } catch {
        // Storage is blocked or full: the tick lasts until the page is closed.
      }
    },
  };
}
export type Steps = ReturnType<typeof useSteps>;
