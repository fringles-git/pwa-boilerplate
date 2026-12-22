import type { Page } from "@playwright/test";
import { expect } from "./test";

// Actions on e2e/fixture/home-page.tsx.

export async function addItem(page: Page, title: string) {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(listed(page).first()).toContainText(title);
}

/** The items on the page, the newest first. */
export const listed = (page: Page) => page.getByRole("main").getByRole("listitem");

export const deleteButton = (page: Page, title: string) =>
  page.getByRole("button", { name: `Delete ${title}`, exact: true });
