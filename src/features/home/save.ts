import { toast } from "@ui-sdk/react/toast";

const SAVED_KEY = "setup-saved";

/** Saves a step in the project's files, through scripts/setup.ts. */
export async function save(step: string, values: unknown, message: string): Promise<boolean> {
  try {
    const response = await fetch("/__setup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ step, values }),
    });
    if (!response.ok) throw new Error(await response.text());
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "This could not be saved.");
    return false;
  }
  // The development server reloads the page on most changes, which closes the notice.
  sessionStorage.setItem(SAVED_KEY, JSON.stringify({ message, at: Date.now() }));
  toast.success(message);
  return true;
}

/** Shows again the notice that a reload closed. */
export function showSaved(): void {
  const saved = sessionStorage.getItem(SAVED_KEY);
  sessionStorage.removeItem(SAVED_KEY);
  if (!saved) return;
  const { message, at } = JSON.parse(saved) as { message: string; at: number };
  if (Date.now() - at < 10_000) toast.success(message);
}
