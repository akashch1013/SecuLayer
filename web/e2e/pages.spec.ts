import { expect, test } from "@playwright/test";

import { expectCleanAxe, guardNetwork, SCREENSHOTS } from "./helpers";

/** The explainer pages: each loads, scans clean and fits the laptop. */
const PAGES: [string, string, string][] = [
  ["/", "Prompt injection, shown and stopped", "home"],
  ["/play", "Pick your target", "play"],
  ["/how", "How SecuLayer works", "how"],
  ["/sources", "Sources", "sources"],
];

for (const [path, heading, name] of PAGES) {
  test(`${name}: loads, clean axe scan, local requests only, no sideways scroll`, async ({
    page,
  }, testInfo) => {
    const offsite = await guardNetwork(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await page.waitForLoadState("networkidle");
    await expectCleanAxe(page);
    const width = page.viewportSize()?.width ?? 0;
    await page.screenshot({ path: `${SCREENSHOTS}m8-${name}-${width}.png`, fullPage: true });

    if (testInfo.project.name === "desktop-1280") {
      await page.getByRole("button", { name: "Large text" }).click();
      await page.mouse.move(0, 0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, "no horizontal scroll in large-text mode").toBe(false);
      await expectCleanAxe(page);
    }
    expect(offsite).toEqual([]);
  });
}

test("a link to a section of how it works scrolls to that section", async ({ page }) => {
  await guardNetwork(page);
  await page.goto("/how#patterns");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How SecuLayer works");
  await expect(page.locator("#patterns")).toBeInViewport();
});

test("sources: every link opens a new tab without a referrer", async ({ page }) => {
  await guardNetwork(page);
  await page.goto("/sources");
  const external = page.locator('main a[href^="http"]');
  expect(await external.count()).toBeGreaterThan(30);
  for (const link of await external.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noreferrer/);
  }
  await expect(page.getByText("Built with Llama")).toBeVisible();
});
