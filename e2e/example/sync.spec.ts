import type { Page } from "@playwright/test";
import { expect, readyOffline, test } from "../test";
import { addNote, deleteFromList } from "./notes";

// The app with sync on, against server/sync-stub.ts. The engine has its own tests, in src/sync/.
const ENDPOINT = "**/api/sync";

const synced = (page: Page) => page.getByText("All changes synced");
const waiting = (page: Page, count: string) => page.getByText(`${count} waiting to sync`);

/** What the server has, among the notes of this test. */
async function onServer(page: Page, title: string) {
  const records: { record: { title: string } }[] = await (
    await page.request.get("/api/sync")
  ).json();
  return records.filter(({ record }) => record.title === title).length;
}

test("changes made offline reach the server once online", async ({ context, page }) => {
  await page.goto("/notes");
  await readyOffline(page);
  await context.setOffline(true);
  await addNote(page, "Written offline");
  await expect(waiting(page, "1 change")).toBeVisible();
  expect(await onServer(page, "Written offline")).toBe(0);

  await context.setOffline(false);
  await expect(synced(page)).toBeVisible();
  expect(await onServer(page, "Written offline")).toBe(1);
});

test("a delete and its undo reach the server", async ({ page }) => {
  await addNote(page, "Deleted, then restored");
  await page.goto("/notes");
  await expect.poll(() => onServer(page, "Deleted, then restored")).toBe(1);
  await deleteFromList(page, "Deleted, then restored");
  await expect.poll(() => onServer(page, "Deleted, then restored")).toBe(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => onServer(page, "Deleted, then restored")).toBe(1);
  await expect(synced(page)).toBeVisible();
});

test.describe("when the server refuses", () => {
  test.use({ serviceWorkers: "block" });

  test("a refused change is explained and can be retried", async ({ page }) => {
    await page.route(ENDPOINT, (route) => route.fulfill({ status: 422 }));
    await addNote(page, "Refused");
    const alert = page.getByRole("alert").filter({ hasText: "1 change could not be synced" });
    await alert.getByText("Show details").click();
    await expect(alert.getByRole("listitem")).toHaveText(
      "“Refused” (notes): Refused by the server (HTTP 422)",
    );

    await page.unroute(ENDPOINT);
    await alert.getByRole("button", { name: "Retry" }).click();
    await expect(synced(page)).toBeVisible();
    await expect(alert).toBeHidden();
    expect(await onServer(page, "Refused")).toBe(1);
  });

  test("an expired session asks to sign in, and syncs after it", async ({ page }) => {
    await page.route(ENDPOINT, (route) => route.fulfill({ status: 401 }));
    await addNote(page, "Private");
    await expect(page.getByText("Sign in again to sync your changes")).toBeVisible();
    await expect(waiting(page, "1 change")).toBeVisible();

    await page.unroute(ENDPOINT);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(synced(page)).toBeVisible();
  });

  test("an erase warns about changes not sent yet", async ({ page }) => {
    await page.route(ENDPOINT, (route) => route.fulfill({ status: 503 }));
    await addNote(page, "Never sent");
    await page.goto("/settings");
    await page.getByRole("button", { name: "Erase data" }).click();
    await expect(page.getByRole("alertdialog")).toContainText(
      "1 change has not been synced and will be lost.",
    );
  });
});
