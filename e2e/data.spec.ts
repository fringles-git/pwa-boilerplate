import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import type { createAgent } from "@ui-sdk/react/agent";
import { APP } from "../src/app";
import { addItem, deleteButton, listed } from "./items";
import { expect, heading, horizontalOverflow, readyOffline, test } from "./test";

type Agent = ReturnType<typeof createAgent>;
declare global {
  interface Window {
    agent: Agent;
    approveAgent: boolean;
  }
}

test.describe("records", () => {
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
});

test.describe("backups and accounts", () => {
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

  const importDialog = (page: Page) =>
    page.getByRole("alertdialog", { name: "Import this backup?" });

  test("an export brings back erased data", async ({ page }) => {
    await addItem(page, "First");
    await addItem(page, "Second");
    const backup = await exportData(page);
    expect(backup).toMatchObject({ schemaVersion: 1, data: { items: [{ title: "First" }, {}] } });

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
    await page.goto("/");
    await expect(listed(page)).toContainText(["Second", "First"]);
  });

  test("an import says what it replaces", async ({ page }) => {
    await addItem(page, "Old title");
    const backup = await exportData(page);
    Object.assign(backup.data.items[0], { title: "New title", updatedAt: Date.now() + 1000 });
    await importData(page, backup);
    await expect(importDialog(page)).toContainText("1 item on this device will be replaced");
    await importDialog(page).getByRole("button", { name: "Import" }).click();
    await expect(page.getByText("Imported 1 item")).toBeVisible();
    await page.goto("/");
    await expect(listed(page)).toContainText(["New title"]);
  });

  test("a file that is not a valid backup changes nothing", async ({ page }) => {
    await addItem(page, "Safe");
    const backup = await exportData(page);
    const alert = page.getByRole("region", { name: "Data" }).getByRole("alert");
    await importData(page, "hello");
    await expect(alert).toContainText("This file is not a backup");
    await importData(page, { ...backup, schemaVersion: 99 });
    await expect(alert).toContainText("newer version of the app");
    await importData(page, { ...backup, data: { items: [{ id: "a", title: "" }] } });
    await expect(alert).toContainText("Nothing was imported");
    await page.goto("/");
    await expect(listed(page)).toContainText(["Safe"]);
  });

  test("an erase asks first, and takes away Undo in every tab", async ({ context, page }) => {
    await addItem(page, "Ghost");
    await addItem(page, "Kept until erased");
    await page.goto("/");
    await deleteButton(page, "Ghost").click();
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
    await expect(page.getByText("No items yet")).toBeVisible();
  });

  test("each user has their own data, in every tab", async ({ context, page }) => {
    // What `switchUser` in src/lib/account.ts does, for an app that has a sign-in page.
    const switchUser = async (user: string) => {
      await page.evaluate(
        ([id, user]) => localStorage.setItem(`${id}-user`, user!),
        [APP.id, user],
      );
      await page.goto("/");
    };
    await page.goto("/");
    await switchUser("alice");
    await addItem(page, "From Alice");
    const other = await context.newPage();
    await other.goto("/");
    await expect(listed(other)).toContainText(["From Alice"]);

    await switchUser("bob");
    for (const tab of [page, other]) await expect(tab.getByText("No items yet")).toBeVisible();
    await switchUser("alice");
    await expect(listed(page)).toContainText(["From Alice"]);
  });
});

test.describe("agents", () => {
  // ui-sdk lets agents use its components directly. This checks that they can find every control by
  // name, and that what cannot be undone needs a person.

  const act = (page: Page, steps: { ref: string; action: string; args?: string[] }[]) =>
    page.evaluate(async (steps) => {
      const result = await window.agent.act({ steps } as Parameters<Agent["act"]>[0]);
      return { ok: result.ok, message: result.error?.message };
    }, steps);

  async function labels(page: Page): Promise<string[]> {
    const entries = await page.evaluate(() =>
      window.agent
        .snapshot()
        .filter((entry) => !entry.offPage && !["more", "closed"].includes(entry.component))
        .map(({ component, label }) => ({ component, label })),
    );
    expect(entries.filter((entry) => !entry.label)).toEqual([]);
    return entries.map((entry) => entry.label!);
  }

  test("an agent can add an item", async ({ page }) => {
    await page.goto("/");
    await expect(heading(page)).toBeVisible();
    expect(await labels(page)).toEqual(expect.arrayContaining(["Title", "Add item"]));
    const added = await act(page, [
      { ref: "Title", action: "setValue", args: ["From an agent"] },
      { ref: "Add item", action: "press" },
    ]);
    expect(added).toEqual({ ok: true });
    await expect(listed(page)).toContainText(["From an agent"]);
  });

  test("an agent needs a person to erase the data", async ({ page }) => {
    await addItem(page, "Item");
    await page.goto("/settings");
    await expect(heading(page)).toBeVisible();
    expect(await labels(page)).toEqual(
      expect.arrayContaining(["Theme", "Export data", "Erase data"]),
    );

    const erase = [{ ref: "Erase data", action: "press" }];
    const agree = [
      { ref: "Erase all data on this device?", action: "press", args: ["Erase everything"] },
    ];
    expect(await act(page, erase)).toEqual({ ok: true });
    expect(await act(page, agree)).toMatchObject({ ok: false });
    await page.evaluate(() => (window.approveAgent = true));
    expect(await act(page, agree)).toEqual({ ok: true });
    await expect(page.getByText("Data erased from this device")).toBeVisible();
  });
});
