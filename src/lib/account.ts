import { APP } from "../app";

// Each user of a device has their own local database, so nobody sees another user's records or
// sends another user's changes. An app without sign-in never calls `switchUser`.

const KEY = `${APP.id}-user`;

function storedUser(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // Site data is blocked.
  }
}

/** The user whose data this page works with, or null before any sign-in. */
export const currentUser = storedUser();

/** The database of the current user. */
export const databaseName =
  currentUser === null ? `${APP.id}-db` : `${APP.id}-db-${encodeURIComponent(currentUser)}`;

/**
 * Call after each sign-in with the user's id, and with null after a sign-out. Reloads the app on
 * that user's data. Changes the previous user has not sent stay on the device until they return.
 */
export function switchUser(userId: string | null): void {
  if (userId === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, userId);
  window.location.reload();
}

/** Reloads this tab when another one switches user. */
export function followUserSwitch(): void {
  window.addEventListener("storage", () => {
    if (storedUser() !== currentUser) window.location.reload();
  });
}
