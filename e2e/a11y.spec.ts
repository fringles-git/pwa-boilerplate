import AxeBuilder from "@axe-core/playwright";
import { expect, heading, test } from "./test";

for (const colorScheme of ["light", "dark"] as const) {
  for (const path of ["/", "/settings"]) {
    test(`${path} has no accessibility problem axe can find, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(heading(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
    });
  }
}
