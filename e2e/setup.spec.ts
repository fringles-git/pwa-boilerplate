import AxeBuilder from "@axe-core/playwright";
import { expect, heading, test } from "./test";

// Against the development server of a copy of the project, as the screens change its files. One
// test at a time: a save restarts the server.
test.describe.configure({ mode: "default" });

test("from the first step to an app that installs and downloads", async ({ page }) => {
  test.setTimeout(90_000);
  const save = page.getByRole("button", { name: "Save and continue" });

  // Not "/", which opens the first step that is left: a retry finds the name saved.
  await page.goto("/?step=name");
  await expect(heading(page)).toHaveText("Name and color");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Plant Diary");
  await save.click();
  await expect(heading(page)).toHaveText("Icon", { timeout: 20_000 });
  await save.click();
  await expect(heading(page)).toHaveText("How should it open?", { timeout: 20_000 });
  await page.getByRole("radio").nth(1).click();
  await save.click();
  await expect(heading(page)).toHaveText("When should it update?", { timeout: 20_000 });
  await page.getByRole("radio").nth(1).click();
  await save.click();
  await expect(heading(page)).toHaveText("Your app is ready", { timeout: 20_000 });

  // The page waits for the server to restart with the settings.
  await expect(page.locator("[inert]")).toHaveCount(0, { timeout: 20_000 });

  await expect(async () => {
    const cdp = await page.context().newCDPSession(page);
    const { url } = await cdp.send("Page.getAppManifest");
    expect(url).toContain("/manifest.webmanifest");
    // What Chrome itself holds against installing the page.
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    const reasons = installabilityErrors.map(({ errorId }) => errorId);
    expect(reasons.filter((reason) => reason !== "in-incognito")).toEqual([]);
  }).toPass();
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(await manifest.json()).toMatchObject({ name: "Plant Diary" });

  const downloading = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("button", { name: "Build and download" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  const archive = Buffer.concat(chunks).toString("latin1");
  for (const file of ["package.json", "server/index.ts", "dist/index.html", "dist/sw.js"]) {
    expect(archive).toContain(file);
  }

  await page.getByRole("button", { name: "Finish and open the app" }).click();
  await expect(heading(page)).toHaveText("Plant Diary");
  await page.reload();
  await expect(heading(page)).toHaveText("Plant Diary");
  await page.getByRole("link", { name: "Change the setup" }).click();
  await expect(heading(page)).toHaveText("Name and color");
});

test("the screens have no accessibility problem axe can find", async ({ page }) => {
  for (const step of ["name", "icon", "window", "updates", "finish"]) {
    await page.goto(`/?step=${step}`);
    await expect(heading(page)).toBeVisible();
    for (const summary of await page.locator("main summary").all()) await summary.click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => [step, id, nodes.map(({ html }) => html)])).toEqual(
      [],
    );
  }
});
