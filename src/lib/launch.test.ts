import { expect, test } from "vite-plus/test";
import { launchTarget } from "./launch";

const open = "https://app.test/notes/1";

test("a link opens its page, with its search and hash", () => {
  expect(launchTarget("https://app.test/settings?tab=data#about", open)).toBe(
    "/settings?tab=data#about",
  );
});

test("the app's icon, the open page and other sites leave the page as it is", () => {
  for (const url of [undefined, open, "https://app.test/", "https://other.test/settings"]) {
    expect(launchTarget(url, open)).toBeUndefined();
  }
});
