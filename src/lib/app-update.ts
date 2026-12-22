import { externalValue } from "./external-value";

// A new version of the app downloads in the background, then waits. The user chooses when to
// reload, so nothing they are typing is lost. With `registerType: "autoUpdate"` in app.config.json,
// it applies at once instead.

const CHECK_INTERVAL_MS = 60 * 60 * 1000;

/** Whether a new version is ready. */
export const updateReady = externalValue(false);
const markReady = () => updateReady.set(true);

/** Looks for new versions, also while the app stays open. Call once, at startup. */
export async function watchForUpdates(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  if (__AUTO_UPDATE__) {
    // On the first visit, the first worker takes over without a reload.
    let controlled = navigator.serviceWorker.controller !== null;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (controlled) window.location.reload();
      controlled = true;
    });
  }
  const registration = await navigator.serviceWorker.ready;

  if (!__AUTO_UPDATE__) {
    if (registration.waiting) markReady();
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed") markReady();
      });
    });
  }

  // The browser only looks for a new version when a page loads.
  let lastCheck = Date.now();
  const check = () => {
    if (document.hidden || Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
    lastCheck = Date.now();
    registration.update().catch(() => {}); // Offline: the next check will do.
  };
  setInterval(check, CHECK_INTERVAL_MS / 4);
  document.addEventListener("visibilitychange", check);
}

/** Reloads on the new version. */
export async function applyUpdate(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  // Nothing is waiting if another tab has already applied it.
  if (!registration?.waiting) return window.location.reload();
  navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), {
    once: true,
  });
  registration.waiting.postMessage({ type: "SKIP_WAITING" });
}
