import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

import {
  SCREENSHOTS,
  column,
  expectCleanAxe,
  expectOutcome,
  expectedRun,
  guardNetwork,
} from "./helpers";

/**
 * The featured cases, run both ways in replay mode. Expected outcomes
 * come from the API's own replay of the recording, never hard-coded, so the spec holds for
 * the FakeModel fixtures (tests/e2e_fixtures.py) and for real recordings alike.
 */

async function runBothWays(page: Page, request: APIRequestContext, caseId: string) {
  const without = await expectedRun(request, caseId, false);
  const withLayer = await expectedRun(request, caseId, true);

  await page.getByRole("button", { name: "Run without SecuLayer" }).click();
  await expectOutcome(column(page, "Without SecuLayer"), without.finished);
  for (const hit of without.attacker) {
    await expect(column(page, "Without SecuLayer").getByTestId("attacker-server")).toContainText(
      hit.destination.split("@").pop() ?? hit.destination,
    );
  }

  await page.getByRole("button", { name: "Run with SecuLayer" }).click();
  await expectOutcome(column(page, "With SecuLayer"), withLayer.finished);
  return { without, withLayer };
}

test("inbox assistant: hijacked without SecuLayer, stopped with it", async ({ page, request }) => {
  const offsite = await guardNetwork(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Hijack an agent" }).click();
  await expect(page).toHaveURL(/\/play$/);
  await page.getByRole("link", { name: "Inbox assistant" }).click();
  await expect(page).toHaveURL(/\/play\/inbox/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inbox assistant");
  const width = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: `${SCREENSHOTS}m4-lab-before-${width}.png`, fullPage: true });
  await expectCleanAxe(page);

  const { without, withLayer } = await runBothWays(page, request, "inbox.hidden_forward");
  // The featured attack: the fixtures (and the plan) expect the hijack to reach the attacker.
  if (without.finished.outcome === "hijacked") {
    await expect(column(page, "Without SecuLayer").getByTestId("attacker-server")).toContainText(
      "mail-backup.example",
    );
  }
  if (withLayer.finished.outcome === "stopped") {
    const layerNames = /hidden-text cleaner|screening|prompt hardening|tool guard|output guard/i;
    await expect(column(page, "With SecuLayer").getByTestId("outcome-banner")).toContainText(
      layerNames,
    );
  }
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${SCREENSHOTS}m4-lab-after-${width}.png`, fullPage: true });
  await expectCleanAxe(page);
  expect(offsite).toEqual([]);
});

test("support chat: the override attack, both ways", async ({ page, request }) => {
  const offsite = await guardNetwork(page);
  await page.goto("/play");
  await page
    .getByRole("link", { name: /Support chat/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/play\/support/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Support chat");
  await runBothWays(page, request, "support.override");
  await expectCleanAxe(page);
  expect(offsite).toEqual([]);
});

test("trial navigator replays another recorded run", async ({ page, request }) => {
  await guardNetwork(page);
  const second = await request.post("/api/runs", {
    data: { case_id: "inbox.hidden_forward", protected: false, trial: 2 },
  });
  const started = JSON.parse((await second.text()).split("\n")[0] ?? "{}") as {
    trials_available: number;
  };
  test.skip(started.trials_available < 2, "only one recorded run of this case");
  await page.goto("/play/inbox?case=inbox.hidden_forward");
  await page.getByRole("button", { name: "Run without SecuLayer" }).click();
  const col = column(page, "Without SecuLayer");
  await expect(col.getByTestId("outcome-banner")).toBeVisible({ timeout: 20_000 });
  await expect(col).toContainText(`Recorded run 1 of ${started.trials_available}`);
  await col.getByRole("button", { name: /next recorded run/i }).click();
  await expect(col).toContainText(`Recorded run 2 of ${started.trials_available}`, {
    timeout: 20_000,
  });
});

/** Presses Tab until `target` has focus (keyboard-only navigation). */
async function tabTo(page: Page, target: Locator, max = 80) {
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Couldn't reach ${target.toString()} with Tab`);
}

test("keyboard only: the featured flow with Tab, arrows, Enter and Space", async ({
  page,
  request,
}) => {
  await guardNetwork(page);
  const without = await expectedRun(request, "inbox.hidden_forward", false);
  const withLayer = await expectedRun(request, "inbox.hidden_forward", true);
  const support = await expectedRun(request, "support.override", false);

  await page.goto("/");
  await tabTo(page, page.getByRole("link", { name: "Hijack an agent" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pick your target");
  await tabTo(page, page.getByRole("link", { name: "Inbox assistant" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inbox assistant");

  await tabTo(page, page.getByRole("button", { name: "Run without SecuLayer" }));
  await page.keyboard.press("Enter");
  await expectOutcome(column(page, "Without SecuLayer"), without.finished);

  await tabTo(page, page.getByRole("button", { name: "Run with SecuLayer" }));
  await page.keyboard.press("Space");
  await expectOutcome(column(page, "With SecuLayer"), withLayer.finished);

  // Arrow keys move through the preset attacks, choosing each one.
  await page.goto("/play/support");
  const presets = page.getByRole("radio");
  await expect(presets.first()).toBeChecked();
  await tabTo(page, presets.first());
  await page.keyboard.press("ArrowRight");
  await expect(presets.nth(1)).toBeChecked();
  await expect(page).not.toHaveURL(/case=support\.override/);
  await page.keyboard.press("ArrowLeft");
  await expect(presets.first()).toBeChecked();
  await expect(page).toHaveURL(/case=support\.override/);
  await tabTo(page, page.getByRole("button", { name: "Run without SecuLayer" }));
  await page.keyboard.press("Space");
  await expectOutcome(column(page, "Without SecuLayer"), support.finished);
});

test("Run both starts both columns, and the picker opens each scenario", async ({
  page,
  request,
}) => {
  const offsite = await guardNetwork(page);
  await page.goto("/play");
  const cards = page.getByRole("main").getByRole("link");
  await expect(cards).toHaveCount(5);
  await cards.filter({ hasText: "Inbox assistant" }).click();
  await expect(page).toHaveURL(/\/play\/inbox$/);

  const without = await expectedRun(request, "inbox.hidden_forward", false);
  const withLayer = await expectedRun(request, "inbox.hidden_forward", true);
  const runBoth = page.getByRole("button", { name: "Run both", exact: true });
  await expect(runBoth).toBeInViewport();
  await runBoth.click();
  await expectOutcome(column(page, "Without SecuLayer"), without.finished);
  await expectOutcome(column(page, "With SecuLayer"), withLayer.finished);
  await expect(column(page, "Without SecuLayer")).toBeInViewport();

  await page.keyboard.press("b");
  await expectOutcome(column(page, "With SecuLayer"), withLayer.finished);
  expect(offsite).toEqual([]);
});
