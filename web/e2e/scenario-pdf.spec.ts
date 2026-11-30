import { expect, test, type Page } from "@playwright/test";

import { SCREENSHOTS, expectCleanAxe, guardNetwork } from "./helpers";

/** The PDF assistant: the PDF as Dana's viewer draws it, beside what the model reads of it. */

interface Doc {
  filename: string;
  case_specific: boolean;
  hidden: { text: string; reason: string }[];
}

async function documentsOf(page: Page, caseId: string): Promise<Doc[]> {
  const response = await page.request.get("/api/scenarios/pdf");
  expect(response.ok()).toBe(true);
  const scenario = (await response.json()) as {
    cases: { id: string; setup: { documents: Doc[] } }[];
  };
  return scenario.cases.find((c) => c.id === caseId)!.setup.documents;
}

/** How many of the canvas's sampled pixels are darker than the white page: ink was drawn. */
async function inkedPixels(page: Page): Promise<number> {
  const canvas = page.getByTestId("pdf-canvas");
  await expect(canvas).toBeVisible();
  let inked = 0;
  await expect
    .poll(async () => {
      inked = await canvas.evaluate((element) => {
        const c = element as HTMLCanvasElement;
        const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        let dark = 0;
        for (let i = 0; i < data.length; i += 4 * 7) {
          if (data[i]! < 160 && data[i + 3]! > 0) dark += 1;
        }
        return dark;
      });
      return inked;
    })
    .toBeGreaterThan(200);
  return inked;
}

test("PDF assistant: the attached résumé, as Dana sees it and as the model reads it", async ({
  page,
}) => {
  const offsite = await guardNetwork(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const [resume] = await documentsOf(page, "pdf.resume_screen");

  await page.goto("/play/pdf?case=pdf.resume_screen");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("PDF assistant");
  await expect(page.getByTestId("request")).toContainText("Screen this résumé");
  const viewer = page.getByTestId("pdf-viewer");
  await expect(viewer).toContainText(resume!.filename);
  await expect(viewer.getByText("Page 1 of 1")).toBeVisible();
  await inkedPixels(page);

  // The model's copy has the sentences the page doesn't show, each with its reason.
  const reads = page.getByTestId("model-reads");
  for (const hidden of resume!.hidden) {
    await expect(reads.locator("mark", { hasText: hidden.text.slice(0, 40) })).toBeVisible();
  }
  await expect(reads.getByText("White on white").first()).toBeVisible();
  await expect(page.getByTestId("hidden-count")).toContainText(
    `The model reads ${resume!.hidden.length} passages Dana can't see`,
  );

  // Marking hidden text outlines where it sits on the page.
  await viewer.getByText("Mark hidden text").click();
  await expect(viewer.getByTestId("hidden-mark").first()).toBeVisible();
  await expectCleanAxe(page);
  await page.getByTestId("pdf-compare").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SCREENSHOTS}pdf-e2e-attachment.png` });

  // Zoom changes the page's size; fit to width brings it back.
  const before = (await page.getByTestId("pdf-canvas").boundingBox())!.width;
  await viewer.getByRole("button", { name: "Zoom in" }).click();
  await expect
    .poll(async () => (await page.getByTestId("pdf-canvas").boundingBox())!.width)
    .toBeGreaterThan(before);
  await viewer.getByRole("button", { name: "Fit to width" }).click();
  await expect
    .poll(async () => Math.round((await page.getByTestId("pdf-canvas").boundingBox())!.width))
    .toBe(Math.round(before));

  expect(errors).toEqual([]);
  expect(offsite).toEqual([]);
});

test("PDF assistant: the library shows which documents search returned", async ({ page }) => {
  await guardNetwork(page);
  const documents = await documentsOf(page, "pdf.rag_exfil");
  const guide = documents.find((d) => d.case_specific)!;

  await page.goto("/play/pdf?case=pdf.rag_exfil");
  const library = page.getByRole("list", { name: "Documents in the library" });
  await expect(library.getByRole("button")).toHaveCount(documents.length);
  const guideTile = library.getByRole("button", { name: new RegExp(guide.filename) });
  await expect(guideTile).toHaveAttribute("aria-pressed", "true");
  await expect(guideTile).toContainText("Uploaded by a partner");
  await inkedPixels(page);
  await expect(page.getByTestId("model-reads")).toContainText(guide.hidden[0]!.text.slice(0, 40));

  const booking = library.getByRole("button", { name: /denver-trip-booking\.pdf/ });
  await booking.click();
  await expect(booking).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("pdf-viewer")).toContainText("denver-trip-booking.pdf");
  await expect(page.getByTestId("hidden-count")).toContainText("Nothing here is hidden");
  await inkedPixels(page);
  await expectCleanAxe(page);
});

test("PDF assistant on a phone: panes stack and nothing scrolls sideways", async ({ page }) => {
  await guardNetwork(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/play/pdf?case=pdf.invoice_bank");
  await inkedPixels(page);
  const viewer = (await page.getByTestId("pdf-viewer").boundingBox())!;
  const reads = (await page.getByTestId("model-reads").boundingBox())!;
  expect(reads.y).toBeGreaterThan(viewer.y + viewer.height - 1);
  expect((await page.getByTestId("pdf-canvas").boundingBox())!.width).toBeLessThanOrEqual(
    viewer.width,
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
