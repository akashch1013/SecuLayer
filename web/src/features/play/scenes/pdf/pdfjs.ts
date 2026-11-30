/**
 * pdf.js, loaded only when a PDF is on screen, so the main bundle stays small. The rest of the
 * PDF view talks to the small interfaces below, not to pdf.js itself, which keeps it easy to
 * test without a canvas.
 */

/** A rendering in progress; cancelling it rejects `promise`. */
export interface PdfRenderTask {
  promise: Promise<void>;
  cancel: () => void;
}

export interface PdfViewport {
  width: number;
  height: number;
  /** [x1, y1, x2, y2] in PDF units to the same corners in viewport pixels. */
  convertToViewportRectangle: (rect: number[]) => number[];
}

/** One run of text as the extractor finds it, drawn or not. */
export interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

export interface PdfPage {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
    transform?: number[];
  }) => PdfRenderTask;
  getTextContent: () => Promise<{ items: (PdfTextItem | { type: string })[] }>;
  cleanup: () => void;
}

export interface PdfDocument {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPage>;
  destroy: () => Promise<void>;
}

type PdfJs = typeof import("pdfjs-dist");

let library: Promise<PdfJs> | null = null;

function pdfjs(): Promise<PdfJs> {
  library ??= Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]).then(([lib, worker]) => {
    // The worker is served from our own origin, which the CSP's script-src 'self' allows.
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib;
  });
  // A failed download can be tried again.
  library.catch(() => {
    library = null;
  });
  return library;
}

/** Fetches the PDF at `url` (same origin) and opens it with pdf.js. */
export async function loadPdf(url: string): Promise<PdfDocument> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { accept: "application/pdf" } });
  } catch {
    throw new Error("The server didn't respond.");
  }
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  const data = new Uint8Array(await response.arrayBuffer());
  const { getDocument } = await pdfjs();
  // No eval: pdf.js must never compile code from a document.
  const document = await getDocument({ data, isEvalSupported: false }).promise;
  return document as unknown as PdfDocument;
}

/** True for the error pdf.js raises when a newer render replaces one in progress. */
export function isCancelled(error: unknown): boolean {
  return error instanceof Error && error.name === "RenderingCancelledException";
}
