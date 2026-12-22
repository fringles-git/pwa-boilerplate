import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { APP } from "../../src/app";
import { expect, test } from "../test";
import { addNote, deleteFromList, listed } from "./notes";

async function exportData(page: Page) {
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export data" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^[\w-]+-\d{4}-\d\d-\d\d\.json$/);
  return JSON.parse(await readFile(await download.path(), "utf8"));
}

async function importData(page: Page, content: unknown) {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import data" }).click();
  await (
    await choosing
  ).setFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(typeof content === "string" ? content : JSON.stringify(content)),
  });
}

async function eraseData(page: Page) {
  await page.getByRole("button", { name: "Erase data" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Erase all data on this device?" });
  await dialog.getByRole("button", { name: "Erase everything" }).click();
  await expect(page.getByText("Data erased from this device")).toBeVisible();
}

const importDialog = (page: Page) => page.getByRole("alertdialog", { name: "Import this backup?" });

test("an export brings back erased data", async ({ page }) => {
  await addNote(page, "First", "Text");
  await addNote(page, "Second");
  const backup = await exportData(page);
  expect(backup).toMatchObject({ schemaVersion: 1, data: { notes: [{ title: "First" }, {}] } });

  await eraseData(page);
  await importData(page, backup);
  await expect(importDialog(page)).toContainText("2 items will be added.");
  await importDialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(importDialog(page)).toBeHidden();
  await importData(page, backup);
  await importDialog(page).getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("Imported 2 items")).toBeVisible();

  await importData(page, backup);
  await expect(page.getByText("already up to date")).toBeVisible();
  await page.goto("/notes");
  await expect(listed(page)).toHaveText(["Second", "First"]);
});

test("an import says what it replaces", async ({ page }) => {
  await addNote(page, "Old title");
  const backup = await exportData(page);
  Object.assign(backup.data.notes[0], { title: "New title", updatedAt: Date.now() + 1000 });
  await importData(page, backup);
  await expect(importDialog(page)).toContainText("1 item on this device will be replaced");
  await importDialog(page).getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("Imported 1 item")).toBeVisible();
  await page.goto("/notes");
  await expect(listed(page)).toHaveText(["New title"]);
});

test("a file that is not a valid backup changes nothing", async ({ page }) => {
  await addNote(page, "Safe");
  const backup = await exportData(page);
  const alert = page.getByRole("region", { name: "Data" }).getByRole("alert");
  await importData(page, "hello");
  await expect(alert).toContainText("This file is not a backup");
  await importData(page, { ...backup, schemaVersion: 99 });
  await expect(alert).toContainText("newer version of the app");
  await importData(page, { ...backup, data: { notes: [{ id: "a", title: "" }] } });
  await expect(alert).toContainText("Nothing was imported");
  await page.goto("/notes");
  await expect(listed(page)).toHaveText(["Safe"]);
});

test("an erase asks first, and takes away Undo in every tab", async ({ context, page }) => {
  await addNote(page, "Ghost");
  await addNote(page, "Kept until erased");
  await page.goto("/notes");
  await deleteFromList(page, "Ghost");
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();

  const other = await context.newPage();
  await other.goto("/settings");
  const erase = other.getByRole("button", { name: "Erase data" });
  await erase.click();
  await other.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
  await expect(erase).toBeFocused();
  await expect(listed(page)).toHaveCount(1);

  await eraseData(other);
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();
  await expect(page.getByText("No notes yet")).toBeVisible();
});

test("each user has their own data, in every tab", async ({ context, page }) => {
  // What `switchUser` in src/lib/account.ts does, for an app that has a sign-in page.
  const switchUser = async (user: string) => {
    await page.evaluate(([id, user]) => localStorage.setItem(`${id}-user`, user!), [APP.id, user]);
    await page.goto("/notes");
  };
  await page.goto("/notes");
  await switchUser("alice");
  await addNote(page, "From Alice");
  const other = await context.newPage();
  await other.goto("/notes");
  await expect(listed(other)).toHaveText(["From Alice"]);

  await switchUser("bob");
  for (const tab of [page, other]) await expect(tab.getByText("No notes yet")).toBeVisible();
  await switchUser("alice");
  await expect(listed(page)).toHaveText(["From Alice"]);
});
