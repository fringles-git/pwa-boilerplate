import { APP } from "../../src/app";
import { expect, heading, horizontalOverflow, readyOffline, test } from "../test";
import { addNote, deleteFromList, listed } from "./notes";

test("a note is created, read, edited and pinned", async ({ page }) => {
  await page.goto("/notes");
  await expect(page.getByText("No notes yet")).toBeVisible();
  await page.getByRole("link", { name: "New note" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("  Trip  ");
  await page.getByRole("textbox", { name: "Text" }).fill("Book\nthe train");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("switch", { name: "Pin to the top" })).toBeFocused();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Save note" }).click();

  await expect(heading(page)).toHaveText("Trip");
  await expect(heading(page)).toBeFocused();
  await expect(page).toHaveTitle(`Trip · ${APP.name}`);
  await expect(page.getByRole("article")).toContainText("Pinned");

  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("switch", { name: "Pin to the top" })).toBeChecked();
  await page.getByRole("textbox", { name: "Title" }).fill("Trip to Rome");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(heading(page)).toHaveText("Trip to Rome");
  await expect(page).toHaveTitle(`Trip to Rome · ${APP.name}`);

  await addNote(page, "Newer");
  await page.goto("/notes");
  await expect(listed(page)).toHaveText(["Trip to Rome", "Newer"]);
  await page.getByRole("button", { name: "Actions for Trip to Rome" }).click();
  await page.getByRole("menuitem", { name: "Unpin" }).click();
  await expect(page.getByRole("img", { name: "Pinned" })).toHaveCount(0);
});

test("Back does not return to a form that was saved", async ({ page }) => {
  await page.goto("/notes");
  await page.getByRole("link", { name: "New note" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("Note");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(heading(page)).toHaveText("Note");
  await page.goBack();
  await expect(page).toHaveURL(/\/notes$/);
});

test("a title is required, and the error says so in the field", async ({ page }) => {
  await page.goto("/notes/new");
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("   ");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await expect(title).toHaveAccessibleDescription("Enter a title.");
  await title.fill("Ok");
  await expect(page.getByRole("main").getByText("Enter a title.")).toBeHidden();
});

test("leaving a changed form asks first", async ({ page }) => {
  await page.goto("/notes/new");
  await page.getByRole("textbox", { name: "Title" }).fill("Draft");
  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await page.getByRole("link", { name: "Settings" }).click();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Draft");

  await page.getByRole("link", { name: "Settings" }).click();
  await dialog.getByRole("button", { name: "Discard changes" }).click();
  await expect(heading(page)).toHaveText("Settings");
});

test("an unchanged form is left without a question", async ({ page }) => {
  await page.goto("/notes/new");
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(heading(page)).toHaveText("Notes");
});

test("the keyboard focus follows deletes and undos in the list", async ({ page }) => {
  for (const title of ["C", "B", "A"]) await addNote(page, title);
  await page.goto("/notes");
  await expect(listed(page)).toHaveText(["A", "B", "C"]);

  await deleteFromList(page, "B");
  await expect(listed(page)).toHaveText(["A", "C"]);
  await expect(page.getByRole("link", { name: "C", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(listed(page)).toHaveText(["A", "B", "C"]);
  await expect(page.getByRole("link", { name: "B", exact: true })).toBeFocused();

  await deleteFromList(page, "C");
  await expect(page.getByRole("link", { name: "B", exact: true })).toBeFocused();
  await deleteFromList(page, "B");
  await deleteFromList(page, "A");
  await expect(page.getByText("No notes yet")).toBeVisible();
  await expect(heading(page)).toBeFocused();
});

test("a note deleted from its page can be restored from the list", async ({ page }) => {
  await addNote(page, "Oops");
  const address = page.url();
  await page.reload(); // The list's files are not loaded yet, so it takes longer to open.
  await expect(heading(page)).toHaveText("Oops");
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector("h1")?.textContent === "Note not found") {
        console.error("The deleted note was reported as not found");
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(heading(page)).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("link", { name: "Oops" })).toBeFocused();

  await page.goto(address);
  await expect(heading(page)).toHaveText("Oops");
});

test("the search is in the address", async ({ page }) => {
  await addNote(page, "Groceries", "milk");
  await addNote(page, "Trip");
  await page.goto("/notes");
  const search = page.getByRole("searchbox", { name: "Search notes" });
  await search.pressSequentially("MILK");
  await expect(listed(page)).toHaveText(["Groceries"]);
  await expect(search).toBeFocused();
  await expect(page).toHaveURL(/\?q=MILK$/);

  await listed(page).click();
  await expect(heading(page)).toHaveText("Groceries");
  await page.goBack();
  await expect(search).toHaveValue("MILK");
  await search.fill("nothing");
  await expect(page.getByText("No matching notes")).toBeVisible();
  await search.fill("");
  await expect(listed(page)).toHaveCount(2);
});

test("a note follows what other tabs do, and a missing one has its own page", async ({
  context,
  page,
}) => {
  await page.goto("/notes/unknown");
  await expect(heading(page)).toHaveText("Note not found");
  await expect(page).toHaveTitle(`Note not found · ${APP.name}`);

  await addNote(page, "Mine");
  const other = await context.newPage();
  await other.goto("/notes");
  await other.getByRole("button", { name: "Actions for Mine" }).click();
  await other.getByRole("menuitem", { name: "Edit" }).click();
  await other.getByRole("textbox", { name: "Title" }).fill("Shared");
  await other.getByRole("button", { name: "Save note" }).click();
  await expect(heading(page)).toHaveText("Shared");
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Shared");
  await page.goBack();
  await other.goto("/notes");
  await deleteFromList(other, "Shared");
  await expect(heading(page)).toHaveText("Note not found");
});

test("an edit is not lost when another tab deletes the note", async ({ context, page }) => {
  await addNote(page, "Original");
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByRole("textbox", { name: "Text" }).fill("Typed for an hour");
  const other = await context.newPage();
  await other.goto("/notes");
  await deleteFromList(other, "Original");
  await expect(other.getByText("No notes yet")).toBeVisible();

  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByRole("article")).toContainText("Typed for an hour");
  await expect(listed(other)).toHaveText(["Original"]);
});

test("a page that cannot read its data fails alone, and can try again", async ({
  page,
  problems,
}) => {
  await addNote(page, "Note");
  await page.getByRole("link", { name: "Notes", exact: true }).first().click();
  await expect(listed(page)).toHaveCount(1);
  await page.evaluate(() => {
    const { get } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.get = () => {
      throw new Error("Broken database");
    };
    Object.assign(window, { repair: () => (IDBObjectStore.prototype.get = get) });
  });
  await listed(page).click();
  await expect(heading(page)).toHaveText("Something went wrong");
  await expect(heading(page)).toBeFocused();
  await page.getByText("Technical details").click();
  await expect(page.getByText("Broken database")).toBeVisible();

  await page.evaluate(() => (window as never as { repair: () => void }).repair());
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(heading(page)).toHaveText("Note");
  problems.length = 0; // React logs the error it caught.
});

test("says so when the device cannot save", async ({ page }) => {
  await page.goto("/notes/new");
  await page.getByRole("textbox", { name: "Title" }).fill("Too much");
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("could not be saved");
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Too much");
});

test("notes are written and kept offline", async ({ context, page }) => {
  await page.goto("/notes");
  await readyOffline(page);
  await context.setOffline(true);
  await addNote(page, "Offline");
  await page.goto("/notes");
  await expect(listed(page)).toHaveText(["Offline"]);
});

for (const width of [320, 768, 1280]) {
  test(`long text does not overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const title = "x".repeat(120);
    await addNote(page, title, "y".repeat(400));
    expect(await horizontalOverflow(page)).toBe(0);
    await page.goto("/notes");
    await deleteFromList(page, title);
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toBeVisible();
    expect(await horizontalOverflow(page)).toBe(0);
    await undo.click({ timeout: 2000 }); // Not under the navigation bar.
    await expect(listed(page)).toHaveCount(1);
  });
}
