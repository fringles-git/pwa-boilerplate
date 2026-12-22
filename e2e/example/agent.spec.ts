import type { Page } from "@playwright/test";
import type { createAgent } from "@ui-sdk/react/agent";
import { expect, heading, test } from "../test";
import { addNote } from "./notes";

// ui-sdk lets agents use its components directly. This checks that they can find every control by
// name, and that what cannot be undone needs a person.

type Agent = ReturnType<typeof createAgent>;
declare global {
  interface Window {
    agent: Agent;
    approveAgent: boolean;
  }
}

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

test("an agent can write and find a note", async ({ page }) => {
  await page.goto("/notes/new");
  await expect(heading(page)).toBeVisible();
  expect(await labels(page)).toEqual(
    expect.arrayContaining(["Title", "Text", "Pin to the top", "Save note"]),
  );
  const written = await act(page, [
    { ref: "Title", action: "setValue", args: ["From an agent"] },
    { ref: "Text", action: "setValue", args: ["Hello"] },
    { ref: "Pin to the top", action: "toggle" },
    { ref: "Save note", action: "press" },
  ]);
  expect(written).toEqual({ ok: true });
  await expect(heading(page)).toHaveText("From an agent");
  await expect(page.getByRole("article")).toContainText("Pinned");

  await page.goto("/notes");
  await expect(page.getByRole("link", { name: "From an agent" })).toBeVisible();
  expect(await labels(page)).toEqual(
    expect.arrayContaining(["Search notes", "Actions for From an agent"]),
  );
});

test("an agent needs a person to erase the data", async ({ page }) => {
  await addNote(page, "Note");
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
