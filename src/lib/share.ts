/** Opens the device's share sheet, or copies the address where there is none. */
export async function share(title: string, url: string): Promise<"shared" | "copied" | "closed"> {
  // Not every browser has it, whatever its type says.
  if (!(navigator as Partial<Navigator>).share) {
    await navigator.clipboard.writeText(url);
    return "copied";
  }
  try {
    await navigator.share({ title, url });
    return "shared";
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return "closed";
    throw error;
  }
}
