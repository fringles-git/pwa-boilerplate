import { APP } from "../src/app";

/** Kept out of the database, so it never reaches a backup or the sync. */
const storageKey = (appId: string) => `${appId}-setup-finished`;

export function isFinished(): boolean {
  try {
    return localStorage.getItem(storageKey(APP.id)) !== null;
  } catch {
    return false;
  }
}

/** Under the new id when the app's just changed, for the page to find after it reloads. */
export function rememberFinished(appId = APP.id): void {
  try {
    localStorage.setItem(storageKey(appId), "");
  } catch {
    // Storage is blocked or full: the setup comes back the next time.
  }
}
