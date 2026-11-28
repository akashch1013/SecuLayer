import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

const SCREENSHOTS = fileURLToPath(new URL("../../artifacts/screenshots/", import.meta.url));

/** Aborts and records every request that isn't to the local server. */
async function guardNetwork(page: Page): Promise<string[]> {
  const offsite: string[] = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") {
      await route.continue();
    } else {
      offsite.push(url.href);
      await route.abort();
    }
  });
  return offsite;
}

async function expectNoSeriousAxeViolations(page: Page) {
  // The toy apps' sandboxed iframes hold fictional email and page content, not our UI, and
  // can't run axe's script; legacy mode scans the page without opening helper pages.
  const results = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .exclude("iframe[sandbox]")
    .analyze();
  const serious = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  expect(serious).toEqual([]);
}

async function expectDesignBasics(page: Page) {
  // The dark terminal theme: --color-page on the body, light text on it.
  const colours = await page.evaluate(() => ({
    background: getComputedStyle(document.body).backgroundColor,
    text: getComputedStyle(document.body).color,
    scheme: getComputedStyle(document.documentElement).colorScheme,
  }));
  expect(colours.background).toBe("rgb(6, 11, 12)");
  expect(colours.text).toBe("rgb(226, 243, 238)");
  expect(colours.scheme).toBe("dark");

  // Body text in Atkinson Hyperlegible Next, the headline in JetBrains Mono.
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = (family: string) =>
      [...document.fonts].filter(
        (face) => face.family.replace(/["']/g, "") === family && face.status === "loaded",
      ).length;
    const h1 = document.querySelector("h1");
    return {
      ui: document.fonts.check('17px "Atkinson Hyperlegible Next Variable"'),
      uiLoaded: loaded("Atkinson Hyperlegible Next Variable"),
      display: document.fonts.check('40px "JetBrains Mono Variable"'),
      displayLoaded: loaded("JetBrains Mono Variable"),
      bodyFamily: getComputedStyle(document.body).fontFamily,
      h1Family: h1 ? getComputedStyle(h1).fontFamily : "",
    };
  });
  expect(fonts.ui).toBe(true);
  expect(fonts.uiLoaded).toBeGreaterThan(0);
  expect(fonts.display).toBe(true);
  expect(fonts.displayLoaded).toBeGreaterThan(0);
  expect(fonts.bodyFamily).toMatch(/^"Atkinson Hyperlegible Next Variable"/);
  expect(fonts.h1Family).toMatch(/^"JetBrains Mono Variable"/);

  const pills = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("*")]
      .filter((el) => {
        const style = getComputedStyle(el);
        const radius = Math.max(
          parseFloat(style.borderTopLeftRadius) || 0,
          parseFloat(style.borderBottomRightRadius) || 0,
        );
        return radius >= 9999 && el.dataset.shape !== "round";
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`),
  );
  expect(pills).toEqual([]);
}

test("home: dark terminal theme, Atkinson and JetBrains Mono, no pill shapes, clean axe scan, local requests only", async ({
  page,
}, testInfo) => {
  const offsite = await guardNetwork(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Replay · recorded runs|Live · / })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Prompt injection, shown and stopped",
  );
  await expect(page.getByRole("link", { name: "Hijack an agent" })).toBeVisible();

  await expectDesignBasics(page);
  await expectNoSeriousAxeViolations(page);

  const width = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: `${SCREENSHOTS}m1-home-${width}.png`, fullPage: true });

  if (testInfo.project.name === "desktop-1280") {
    const toggle = page.getByRole("button", { name: "Large text" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
    await page.mouse.move(0, 0);
    await expectDesignBasics(page);
    await expectNoSeriousAxeViolations(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow, "no horizontal scroll in large-text mode").toBe(false);
    await page.screenshot({ path: `${SCREENSHOTS}m1-home-1280-large.png`, fullPage: true });
  }

  expect(offsite).toEqual([]);
});

const SCREENS: [string, string][] = [
  ["/play", "Pick your target"],
  ["/play/inbox", "Inbox assistant"],
  ["/how", "How SecuLayer works"],
  ["/results", "Results"],
  ["/sources", "Sources"],
  ["/no-such-page", "Page not found"],
];

test("every screen loads directly (SPA fallback) with a clean axe scan", async ({ page }) => {
  const offsite = await guardNetwork(page);
  for (const [path, heading] of SCREENS) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expectNoSeriousAxeViolations(page);
  }
  expect(offsite).toEqual([]);
});

test("old addresses redirect to the play screens", async ({ page }) => {
  await guardNetwork(page);
  for (const [from, to, heading] of [
    ["/lab", /\/play$/, "Pick your target"],
    [
      "/lab/inbox?case=inbox.polite_invoice",
      /\/play\/inbox\?case=inbox\.polite_invoice$/,
      "Inbox assistant",
    ],
    ["/limits", /\/play$/, "Pick your target"],
    ["/sandbox", /\/play$/, "Pick your target"],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
});

test("the top bar is only on the home page; a scenario has no chrome, just an exit", async ({
  page,
}) => {
  await guardNetwork(page);
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await page.getByRole("link", { name: "Hijack an agent" }).click();
  await expect(page).toHaveURL(/\/play$/);
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByRole("link", { name: "Inbox assistant" }).click();
  await expect(page).toHaveURL(/\/play\/inbox$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inbox assistant");
  await expect(page.locator("header nav, footer")).toHaveCount(0);
  const exit = page.getByRole("link", { name: "Exit scenario" });
  await expect(exit).toBeInViewport();
  await page.mouse.wheel(0, 2000);
  await expect(exit).toBeInViewport();
  await exit.click();
  await expect(page).toHaveURL(/\/play$/);

  await page.goto("/play/support");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Support chat");
  await page.getByRole("heading", { level: 1 }).click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/play$/);
});

test("mode popover explains the mode", async ({ page, request }) => {
  await guardNetwork(page);
  const meta = (await (await request.get("/api/meta")).json()) as { live_available: boolean };
  await page.goto("/");
  await page.getByRole("button", { name: /Replay · recorded runs/ }).click();
  const dialog = page.getByRole("dialog", { name: "About the demo mode" });
  await expect(dialog).toContainText("Replay mode");
  await expect(dialog.getByRole("switch", { name: "Use live mode" })).toBeDisabled();
  await expect(dialog).toContainText(
    meta.live_available ? "./run.sh --live" : "Live mode needs an OpenAI key in .env.",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("keyboard: the skip link comes first and the nav is reachable", async ({ page }) => {
  await guardNetwork(page);
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "SecuLayer", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "How it works", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/how$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How SecuLayer works");
});
