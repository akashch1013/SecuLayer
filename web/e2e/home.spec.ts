import { expect, test, type Page } from "@playwright/test";

import { expectCleanAxe, guardNetwork, SCREENSHOTS } from "./helpers";

/** The landing hero: the 3D scene (or its still backdrop), the five lines and the one button. */

// Headless Chromium renders WebGL in software unless asked for the GPU, and the page then
// (rightly) keeps the still backdrop.
test.use({ launchOptions: { args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] } });

/** Whether this machine can draw the scene on a GPU. */
const hasGpu = (page: Page) =>
  page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return !/swiftshader|llvmpipe|softpipe|software/i.test(name);
  });

const scene = (page: Page) => page.getByTestId("hero-scene");
const cta = (page: Page) => page.getByRole("link", { name: "Hijack an agent" });

test("home: the self-hosted 3D scene loads, nothing leaves the computer, the button opens the picker", async ({
  page,
}) => {
  const offsite = await guardNetwork(page);
  const requested: string[] = [];
  page.on("request", (r) => requested.push(r.url()));
  await page.goto("/");
  await expect(cta(page)).toBeInViewport();
  // The still backdrop is right only without a GPU; anywhere else it means the scene broke.
  const gpu = await hasGpu(page);
  await expect(scene(page)).toHaveAttribute("data-state", gpu ? "ready" : "fallback", {
    timeout: 30_000,
  });
  expect(requested.some((url) => url.endsWith("/scene/scene.splinecode"))).toBe(gpu);
  await expect(page.getByTestId("hero-lines")).toHaveAttribute("data-typing", "false", {
    timeout: 20_000,
  });
  await expectCleanAxe(page);
  await page.screenshot({ path: `${SCREENSHOTS}unit1-home.png` });

  // The scene must not swallow the wheel: the page still scrolls over it.
  await page.mouse.move(100, 400);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await cta(page).click();
  await expect(page).toHaveURL(/\/play$/);
  expect(offsite).toEqual([]);
});

test("home: under reduced motion the still backdrop shows and the scene is never fetched", async ({
  page,
}) => {
  const offsite = await guardNetwork(page);
  const requested: string[] = [];
  page.on("request", (r) => requested.push(r.url()));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(scene(page)).toHaveAttribute("data-state", "fallback");
  await expect(page.getByTestId("hero-lines")).toHaveAttribute("data-typing", "false");
  await expect(cta(page)).toBeInViewport();
  await page.waitForLoadState("networkidle");
  expect(requested.filter((url) => /spline/i.test(url))).toEqual([]);
  await expectCleanAxe(page);
  await page.screenshot({ path: `${SCREENSHOTS}unit1-home-reduced-motion.png` });
  expect(offsite).toEqual([]);
});

test("home: if the scene file can't load, the page still works", async ({ page }) => {
  await guardNetwork(page);
  await page.route("**/scene/scene.splinecode", (route) => route.abort());
  await page.goto("/");
  test.skip(!(await hasGpu(page)), "without a GPU the scene file is never requested");
  await expect(scene(page)).toHaveAttribute("data-state", "fallback", { timeout: 30_000 });
  await cta(page).click();
  await expect(page).toHaveURL(/\/play$/);
});
