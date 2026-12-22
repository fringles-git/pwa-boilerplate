/** Moves the focus to the page's title. `PageHeader` makes it focusable. */
export function focusHeading(): void {
  // Scrolling is left to the router, which restores the position on Back.
  document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
}

/** Attribute for the link or button that stands for a record in a list. */
export const recordTarget = (id: string) => ({ "data-record": id });

/** The record to focus once `id` is deleted: the next one, or else the previous one. */
export function neighborOf(id: string): string | undefined {
  const ids = [...document.querySelectorAll<HTMLElement>("[data-record]")].map(
    (element) => element.dataset.record,
  );
  const index = ids.indexOf(id);
  return index === -1 ? undefined : (ids[index + 1] ?? ids[index - 1]);
}

/**
 * Focuses a record of the list, waiting a moment for it to show, or else the page's title. Without
 * it, the focus is lost with the button that was just deleted.
 */
export async function focusRecord(id: string | undefined): Promise<void> {
  for (let frame = 0; id && frame < 30; frame++) {
    await new Promise(requestAnimationFrame);
    const target = document.querySelector<HTMLElement>(`[data-record="${CSS.escape(id)}"]`);
    if (target) return target.focus();
  }
  focusHeading();
}
