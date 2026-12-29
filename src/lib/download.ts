/** Saves a file through the browser's download. */
export function download(filename: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Some browsers read the file after `click()` returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function downloadJson(filename: string, value: unknown): void {
  download(filename, new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
}
