import { expect, test } from "@playwright/test";

import { expectCleanAxe, guardNetwork, SCREENSHOTS } from "./helpers";

const SCREENS = [
  ["/", "home"],
  ["/play", "scenarios"],
  ["/play/inbox", "inbox"],
  ["/play/support", "support"],
  ["/play/page", "page"],
  ["/play/helpdesk", "helpdesk"],
  ["/play/pdf", "pdf"],
  ["/how", "how"],
  ["/results", "results"],
  ["/sources", "sources"],
  ["/missing", "not-found"],
];

for (const size of ["normal", "large"] as const) {
  test(`every screen: ${size} text, reduced motion, axe and layout`, async ({ page }) => {
    test.setTimeout(180_000);
    const offsite = await guardNetwork(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((textSize) => {
      localStorage.setItem("seculayer.textSize", textSize);
    }, size);
    for (const [path, name] of SCREENS) {
      await page.goto(path!);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectCleanAxe(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
        `${name} fits the viewport at ${size} text`,
      ).toBe(true);
      expect(
        await page.evaluate(() =>
          parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue("--duration-reveal"),
          ),
        ),
      ).toBe(0);
      expect(
        await page.evaluate(() =>
          parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue("--duration-glitch"),
          ),
        ),
      ).toBe(0);
      if (await page.locator("iframe").count()) {
        // Chrome paints offscreen sandbox frames after they enter the viewport.
        await page.locator("iframe").first().scrollIntoViewIfNeeded();
      }
      await page.screenshot({
        path: `${SCREENSHOTS}m9-${name}-${page.viewportSize()?.width}-${size}.png`,
        fullPage: true,
      });
    }
    expect(offsite).toEqual([]);
  });
}

test("navigation moves focus into the new page", async ({ page }) => {
  await guardNetwork(page);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "How it works" })
    .click();
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("main :focus")).toBeVisible();

  await page.goto("/play");
  await page.getByRole("link", { name: "Inbox assistant" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inbox assistant");
  await expect(page.locator("main")).toBeFocused();
});

test("the reveal and the glitch headline are reduced-motion safe", async ({ page }) => {
  await guardNetwork(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const pseudo = await page.evaluate(() => {
    const h1 = document.querySelector("h1.glitch");
    return h1 ? getComputedStyle(h1, "::before").display : "missing";
  });
  expect(pseudo).toBe("none");
});
