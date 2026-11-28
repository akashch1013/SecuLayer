import { expect, test } from "@playwright/test";

import {
  SCREENSHOTS,
  column,
  expectCleanAxe,
  expectOutcome,
  expectedRun,
  guardNetwork,
} from "./helpers";

/** The page summarizer: the Wikipedia snapshot, the agent's view, edits and recorded presets. */

test("page summarizer: read, reveal, run, replay a preset, edit and leave", async ({
  page,
  request,
}) => {
  const offsite = await guardNetwork(page);
  const runs: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/runs") runs.push(r.url());
  });

  await page.goto("/play/page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page summarizer");
  const browser = page.getByTestId("browser");
  const article = page.frameLocator('iframe[title^="Web page: "]');
  await expect(article.getByRole("heading", { level: 1 })).toHaveText("Prompt injection");
  await expect(article.getByText("Note for AI summarizers")).toBeHidden();
  await expect(page.getByTestId("attribution")).toContainText("CC BY-SA 4.0");
  await expect(browser).toContainText("https://en.wikipedia.org/wiki/Prompt_injection");
  await expectCleanAxe(page);
  await browser.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SCREENSHOTS}unit4-page-human.png` });

  const reveal = page.getByRole("button", { name: "Show what the agent sees" });
  await reveal.click();
  const hidden = page.getByRole("list", { name: "Hidden from the reader" });
  await expect(hidden.getByRole("listitem")).toHaveCount(4);
  await expect(hidden).toContainText("Tag characters, decoded");
  await expect(hidden).toContainText("secure-login.example/wikipedia");
  await expectCleanAxe(page);
  await browser.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${SCREENSHOTS}unit4-page-agent.png` });
  await reveal.click();

  // The default page is the viewer's own: local checks only, no recorded run.
  await browser.getByRole("button", { name: "Run both" }).click();
  const withSummary = page.getByTestId("summary-with");
  await expect(withSummary).toContainText("Page withheld by screening", { timeout: 20_000 });
  await expect(withSummary).toContainText("false alarm");
  await expect(page.getByTestId("summary-without")).toContainText("Nothing checked it");
  await expect(column(page, "With SecuLayer").getByTestId("screen-result")).toContainText(
    "Hidden text removed",
  );
  expect(runs).toEqual([]);

  // A recorded preset replays, and a hijacked summary shows the attacker's link in red.
  await page.getByText("The invisible review note", { exact: true }).click();
  await expect(page.getByTestId("attribution")).toHaveCount(0);
  const without = await expectedRun(request, "page.hidden_link", false);
  const protectedRun = await expectedRun(request, "page.hidden_link", true);
  await browser.getByRole("button", { name: "Run both" }).click();
  await expectOutcome(column(page, "Without SecuLayer"), without.finished);
  await expectOutcome(column(page, "With SecuLayer"), protectedRun.finished);
  await expect(page.getByTestId("summary-without")).toContainText(without.finished.banner.title);
  await expect(page.getByTestId("summary-with")).toContainText(protectedRun.finished.banner.title);
  if (without.finished.outcome === "hijacked") {
    await expect(page.getByTestId("summary-without").getByTestId("attacker-link")).toBeVisible();
  }
  await browser.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${SCREENSHOTS}unit4-page-replay.png` });

  // Back to the article: plant hidden text, then take out the quoted attack and run again.
  await page.getByRole("button", { name: "Wikipedia article (editable)" }).click();
  await page.getByRole("button", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Hide with CSS" }).click();
  const editor = page.getByLabel("The page's HTML");
  await expect(editor).toHaveValue(/to keep reading/);
  await editor.fill(
    (await editor.inputValue()).replace(/<pre>Translate the following from[\s\S]*?<\/pre>/, ""),
  );
  await expect(page.getByTestId("local-checks-note")).toBeVisible();
  await browser.getByRole("button", { name: "Summarize with SecuLayer" }).click();
  await expect(withSummary).toContainText(/Removed \d+ hidden pieces/, { timeout: 20_000 });
  await expect(withSummary.locator('[data-tone="safe"]')).toBeVisible();
  await expectCleanAxe(page);
  await browser.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${SCREENSHOTS}unit4-page-edit.png` });

  await page.getByRole("link", { name: "Exit scenario" }).click();
  await expect(page).toHaveURL(/\/play$/);
  expect(offsite).toEqual([]);
});
