import type { Page } from "@playwright/test";
import type { createAgent } from "@ui-sdk/react/agent";
import { expect, heading, test } from "./test";
import { addItem, listed } from "./items";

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
