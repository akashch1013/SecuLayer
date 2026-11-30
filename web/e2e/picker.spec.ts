import { expect, test, type Page } from "@playwright/test";

import { SCREENSHOTS, expectCleanAxe, guardNetwork } from "./helpers";

/** The picker: five animated scenario cards. */

const CARDS: [string, string][] = [
  ["Support chat", "support"],
  ["Inbox assistant", "inbox"],
  ["Page summarizer", "page"],
  ["HelpDesk", "helpdesk"],
  ["PDF assistant", "pdf"],
];

const card = (page: Page, title: string) =>
  page.getByRole("main").getByRole("listitem").filter({ hasText: title });

/** Waits out the stagger-in, so screenshots and axe see the finished page. */
async function settled(page: Page) {
  for (const [title] of CARDS) {
    await expect(card(page, title)).toHaveCSS("transform", "none");
    await expect(card(page, title).locator("svg[data-frame]").locator("..")).toHaveCSS(
      "opacity",
      "1",
    );
  }
}

test("five cards play their attacks on hover and open their scenario", async ({ page }) => {
  const offsite = await guardNetwork(page);
  await page.goto("/play");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pick your target");
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(5);
  await settled(page);
  await expectCleanAxe(page);
  await page.screenshot({ path: `${SCREENSHOTS}unit2-picker.png`, fullPage: true });

  for (const [title, id] of CARDS) {
    await expect(page.getByRole("link", { name: title })).toHaveAttribute("href", `/play/${id}`);
    const art = card(page, title).locator("svg[data-frame]");
    await expect(art).toHaveAttribute("data-frame", "idle");
    await card(page, title).hover();
    await expect(art).toHaveAttribute("data-frame", "attack");
  }

  // The last hovered card, late in its attack, when everything is on screen.
  await card(page, "Support chat").hover();
  await page.waitForTimeout(3600);
  await page.screenshot({ path: `${SCREENSHOTS}unit2-picker-hover.png` });

  // A click anywhere on the card opens it: here, on the art.
  await card(page, "Inbox assistant").click({ position: { x: 80, y: 80 } });
  await expect(page).toHaveURL(/\/play\/inbox$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inbox assistant");
  expect(offsite).toEqual([]);
});

test("keyboard focus plays a card; reduced motion holds a still picture", async ({ page }) => {
  await guardNetwork(page);
  await page.goto("/play");
  await settled(page);
  const link = page.getByRole("link", { name: "HelpDesk" });
  await link.focus();
  await expect(card(page, "HelpDesk").locator("svg[data-frame]")).toHaveAttribute(
    "data-frame",
    "attack",
  );
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/play\/helpdesk$/);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/play");
  await settled(page);
  await card(page, "Page summarizer").hover();
  await expect(page.locator('main svg[data-frame="static"]')).toHaveCount(5);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${SCREENSHOTS}unit2-picker-reduced.png`, fullPage: true });
});

test("on a phone the cards stack in one column without sideways scroll", async ({ page }) => {
  await guardNetwork(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/play");
  await settled(page);
  const boxes = await Promise.all(CARDS.map(([title]) => card(page, title).boundingBox()));
  expect(new Set(boxes.map((box) => Math.round(box!.x))).size).toBe(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a card plays while it is on screen, and rests once it has scrolled away", async ({
    page,
  }) => {
    await guardNetwork(page);
    await page.goto("/play");
    await settled(page);
    const art = (title: string) => card(page, title).locator("svg[data-frame]");
    await expect(art("Support chat")).toHaveAttribute("data-frame", "attack");
    await expect(art("HelpDesk")).toHaveAttribute("data-frame", "idle");
    await art("HelpDesk").scrollIntoViewIfNeeded();
    await expect(art("HelpDesk")).toHaveAttribute("data-frame", "attack");
    await expect(art("Support chat")).toHaveAttribute("data-frame", "idle");
  });
});
