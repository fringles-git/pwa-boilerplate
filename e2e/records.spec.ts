import { expect, heading, horizontalOverflow, readyOffline, test } from "./test";
import { addItem, deleteButton, listed } from "./items";

test("the keyboard focus follows deletes and undos", async ({ page }) => {
  for (const title of ["C", "B", "A"]) await addItem(page, title);
  await expect(listed(page)).toHaveCount(3);

  await deleteButton(page, "B").click();
  await expect(listed(page)).toHaveCount(2);
  await expect(deleteButton(page, "C")).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(listed(page)).toHaveCount(3);
  await expect(deleteButton(page, "B")).toBeFocused();

  await deleteButton(page, "C").click();
  await expect(deleteButton(page, "B")).toBeFocused();
  await deleteButton(page, "B").click();
  await deleteButton(page, "A").click();
  await expect(page.getByText("No items yet")).toBeVisible();
  await expect(heading(page)).toBeFocused();
});

test("records are written and kept offline", async ({ context, page }) => {
  await page.goto("/");
  await readyOffline(page);
  await context.setOffline(true);
  await addItem(page, "Offline");
  await page.reload();
  await expect(listed(page)).toHaveCount(1);
});

test("a save that fails is reported to the page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Title" }).fill("Too much");
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByText("Not saved.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Too much");
});

test("a page that cannot read its data fails alone, and can try again", async ({
  page,
  problems,
}) => {
  await addItem(page, "Item");
  await page.goto("/settings"); // Loads the page again: Dexie answers a repeated query from memory.
  await expect(heading(page)).toHaveText("Settings");
  await page.evaluate(() => {
    // oxlint-disable-next-line typescript/unbound-method -- put back as it was, never called here
    const { getAll } = IDBIndex.prototype;
    IDBIndex.prototype.getAll = () => {
      throw new Error("Broken database");
    };
    Object.assign(window, { repair: () => (IDBIndex.prototype.getAll = getAll) });
  });
  await page.getByRole("link", { name: "Home" }).click();
  await expect(heading(page)).toHaveText("Something went wrong");
  await expect(heading(page)).toBeFocused();
  await page.getByText("Technical details").click();
  await expect(page.getByText("Broken database")).toBeVisible();

  await page.evaluate(() => (window as never as { repair: () => void }).repair());
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(listed(page)).toHaveCount(1);
  problems.length = 0; // React logs the error it caught.
});

for (const width of [320, 1280]) {
  test(`Undo stays within reach at ${width}px, after a long title`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const title = "x".repeat(120);
    await addItem(page, title);
    await deleteButton(page, title).click();
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toBeVisible();
    expect(await horizontalOverflow(page)).toBe(0);
    await undo.click({ timeout: 2000 }); // Not under the navigation bar.
    await expect(listed(page)).toHaveCount(1);
  });
}
