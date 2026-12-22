import type { Page } from "@playwright/test";
import { expect, heading } from "../test";

export async function addNote(page: Page, title: string, body = "") {
  await page.goto("/notes/new");
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("textbox", { name: "Text" }).fill(body);
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(heading(page)).toHaveText(title);
}

/** The titles in the list, in order. */
export const listed = (page: Page) =>
  page.getByRole("main").getByRole("listitem").getByRole("link");

export async function deleteFromList(page: Page, title: string) {
  await page.getByRole("button", { name: `Actions for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
}
