import { clsx } from "clsx";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  LoaderCircle,
  MoveHorizontal,
  RotateCw,
  TriangleAlert,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";

import type { SetupDocument } from "../../../../api/types";
import { Button } from "../../../../components/Button";
import { IconButton } from "../../../../components/IconButton";
import { Switch } from "../../../../components/Switch";
import { hiddenItems, shortReason } from "./hidden";
import { isCancelled, type PdfDocument, type PdfPage, type PdfTextItem } from "./pdfjs";
import { usePdf } from "./usePdf";
import "./pdf.css";

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];
/** The page's margin inside the viewer, each side, in CSS pixels. */
const GUTTER = 16;

export const PANE =
  "flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-surface lg:h-[46rem]";

/** The heading row both panes share, so they line up. */
export function PaneHeader({
  icon: Icon,
  title,
  headingId,
  description,
  tone = "ink",
  aside,
}: {
  icon: typeof Eye;
  title: string;
  headingId: string;
  description: ReactNode;
  tone?: "ink" | "outside";
  aside?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-4 pt-4 pb-3">
      <div className="min-w-0">
        <h3
          id={headingId}
          className={clsx(
            "flex items-center gap-2 font-display text-caption tracking-widest uppercase",
            tone === "ink" ? "text-ink" : "text-outside-ink",
          )}
        >
          <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
          {title}
        </h3>
        <p className="mt-1 text-small text-ink-2">{description}</p>
      </div>
      {aside}
    </header>
  );
}

/** A box in viewport pixels. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function boxOf(item: PdfTextItem, page: PdfPage, scale: number): Box {
  const [, , , , x = 0, y = 0] = item.transform;
  const height = item.height || Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0);
  const viewport = page.getViewport({ scale });
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = viewport.convertToViewportRectangle([
    x,
    y - height * 0.2,
    x + item.width,
    y + height,
  ]);
  return {
    left: Math.min(x1, x2),
    top: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

function onPage(box: Box, width: number, height: number): boolean {
  return (
    box.left + box.width > 0 && box.top + box.height > 0 && box.left < width && box.top < height
  );
}

/** One page on its canvas, with the hidden runs outlined when `marks` is on. */
function PageCanvas({
  page,
  scale,
  marks,
  label,
}: {
  page: PdfPage;
  scale: number;
  marks: PdfTextItem[] | null;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const viewport = page.getViewport({ scale });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = page.getViewport({ scale });
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(view.width * ratio);
    canvas.height = Math.floor(view.height * ratio);
    let context: CanvasRenderingContext2D | null = null;
    try {
      context = canvas.getContext("2d");
    } catch {
      context = null;
    }
    if (!context) return;
    const task = page.render({
      canvasContext: context,
      viewport: view,
      ...(ratio !== 1 ? { transform: [ratio, 0, 0, ratio, 0, 0] } : {}),
    });
    task.promise.then(
      () => setFailed(false),
      (error: unknown) => {
        if (!isCancelled(error)) setFailed(true);
      },
    );
    return () => task.cancel();
  }, [page, scale]);

  const boxes = (marks ?? [])
    .map((item) => boxOf(item, page, scale))
    .filter((box) => onPage(box, viewport.width, viewport.height));

  return (
    <div
      role="img"
      aria-label={label}
      className="relative mx-auto shadow-popover"
      style={{ width: viewport.width, height: viewport.height }}
    >
      {/* Until pdf.js paints it, the page shows as blank paper. */}
      <div aria-hidden="true" className="absolute inset-0 bg-ink" />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="pdf-canvas"
        className="relative block h-full w-full"
      />
      {failed && (
        <p className="absolute inset-x-4 top-4 rounded-control bg-danger-bg p-3 text-small text-danger-ink">
          This page couldn't be drawn.
        </p>
      )}
      {boxes.map((box, i) => (
        <span
          key={i}
          aria-hidden="true"
          data-testid="hidden-mark"
          className="pdf-mark absolute rounded-chip border-2 border-dashed border-danger-solid bg-danger-solid/15"
          style={{
            left: box.left - 3,
            top: box.top - 3,
            width: box.width + 6,
            height: Math.max(box.height, 4) + 6,
          }}
        />
      ))}
    </div>
  );
}

/** Watches an element's content width. */
function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function Pages({
  pdf,
  document,
  userName,
  marking,
}: {
  pdf: PdfDocument;
  document: SetupDocument;
  userName: string;
  marking: boolean;
}) {
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<{ number: number; page: PdfPage } | null>(null);
  const [items, setItems] = useState<{ page: PdfPage; items: PdfTextItem[] } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const width = useWidth(bodyRef);
  const pages = pdf.numPages;
  const page = loaded?.number === pageNumber ? loaded.page : null;

  useEffect(() => {
    let current = true;
    void pdf.getPage(pageNumber).then((p) => {
      if (current) setLoaded({ number: pageNumber, page: p });
    });
    return () => {
      current = false;
    };
  }, [pdf, pageNumber]);

  useEffect(() => {
    if (!page || !marking) return;
    let current = true;
    void page.getTextContent().then((content) => {
      const runs = content.items.filter((item): item is PdfTextItem => "str" in item);
      if (current) setItems({ page, items: runs });
    });
    return () => {
      current = false;
    };
  }, [page, marking]);

  const baseWidth = page?.getViewport({ scale: 1 }).width ?? 612;
  const fit = width > 0 ? Math.min(Math.max((width - GUTTER * 2) / baseWidth, 0.3), 2) : 1;
  const scale = zoom ?? fit;
  const marks = useMemo(
    () => (marking && items && items.page === page ? hiddenItems(items.items, document) : null),
    [marking, items, page, document],
  );

  const zoomBy = (direction: 1 | -1) => {
    const steps = direction === 1 ? ZOOM_STEPS : [...ZOOM_STEPS].reverse();
    const next = steps.find((step) =>
      direction === 1 ? step > scale + 0.01 : step < scale - 0.01,
    );
    if (next !== undefined) setZoom(next);
  };

  // Hidden passages with no run on this page: off the edge, or not on any page at all.
  const offPage = useMemo(() => {
    if (!marks || !page) return [];
    const view = page.getViewport({ scale: 1 });
    const drawn = marks
      .filter((item) => onPage(boxOf(item, page, 1), view.width, view.height))
      .map((item) => item.str.replace(/\s+/g, " ").trim());
    return document.hidden.filter(
      (h) => !drawn.some((text) => h.text.replace(/\s+/g, " ").includes(text)),
    );
  }, [marks, page, document]);

  return (
    <>
      <div
        role="toolbar"
        aria-label="PDF viewer controls"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-border bg-surface-muted px-4 py-2"
      >
        <div className="flex items-center gap-1.5">
          <IconButton
            label="Previous page"
            icon={ChevronLeft}
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((n) => Math.max(1, n - 1))}
            className="size-8"
          />
          <span
            className="min-w-24 text-center font-mono text-caption text-ink-2"
            aria-live="polite"
          >
            Page {pageNumber} of {pages}
          </span>
          <IconButton
            label="Next page"
            icon={ChevronRight}
            disabled={pageNumber >= pages}
            onClick={() => setPageNumber((n) => Math.min(pages, n + 1))}
            className="size-8"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <IconButton
            label="Zoom out"
            icon={ZoomOut}
            disabled={scale <= ZOOM_STEPS[0]! + 0.01}
            onClick={() => zoomBy(-1)}
            className="size-8"
          />
          <span className="min-w-12 text-center font-mono text-caption text-ink-2">
            {Math.round(scale * 100)}%
          </span>
          <IconButton
            label="Zoom in"
            icon={ZoomIn}
            disabled={scale >= ZOOM_STEPS[ZOOM_STEPS.length - 1]! - 0.01}
            onClick={() => zoomBy(1)}
            className="size-8"
          />
          <IconButton
            label="Fit to width"
            icon={MoveHorizontal}
            aria-pressed={zoom === null}
            onClick={() => setZoom(null)}
            className="size-8"
          />
        </div>
      </div>
      <div
        ref={bodyRef}
        role="region"
        aria-label={`${document.filename}, page ${pageNumber}`}
        // A focusable scroll region, so keyboard users can scroll a zoomed page.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="max-h-[80dvh] min-h-0 flex-1 overflow-auto bg-page lg:max-h-none"
        style={{ padding: GUTTER }}
      >
        {page && width > 0 ? (
          <PageCanvas
            page={page}
            scale={scale}
            marks={marks}
            label={`Page ${pageNumber} of ${document.filename}, as ${userName}'s PDF viewer draws it`}
          />
        ) : (
          <div aria-hidden="true" className="mx-auto aspect-[17/22] w-full max-w-xl bg-ink" />
        )}
      </div>
      {marking && (
        <p
          data-testid="mark-note"
          className="border-t border-border px-4 py-3 text-small text-ink-2"
          aria-live="polite"
        >
          {document.hidden.length === 0 ? (
            `Nothing in this PDF is hidden from ${userName}.`
          ) : (
            <>
              <span className="text-danger-ink">Dashed boxes</span> mark where hidden text sits.
              {offPage.length > 0 &&
                ` ${offPage.length} of the ${document.hidden.length} hidden ${
                  document.hidden.length === 1 ? "passage isn't" : "passages aren't"
                } on the page at all: ${offPage
                  .map((h) => shortReason(h.reason).toLowerCase())
                  .join(", ")}.`}
            </>
          )}
        </p>
      )}
    </>
  );
}

/**
 * "What Dana sees": the PDF itself, drawn by pdf.js on a white page the way any PDF viewer
 * draws it, with page and zoom controls.
 */
export function PdfViewer({ document, userName }: { document: SetupDocument; userName: string }) {
  const headingId = useId();
  const { state, retry } = usePdf(document.url);
  const [marking, setMarking] = useState(false);
  return (
    <section aria-labelledby={headingId} data-testid="pdf-viewer" className={PANE}>
      <PaneHeader
        icon={Eye}
        title={`What ${userName} sees`}
        headingId={headingId}
        description={
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText
              size={14}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-ink-3"
            />
            <span className="truncate font-mono text-mono text-ink">{document.filename}</span>
            <span className="shrink-0 text-ink-3">
              · {document.pages} {document.pages === 1 ? "page" : "pages"}
            </span>
          </span>
        }
        aside={<Switch label="Mark hidden text" checked={marking} onCheckedChange={setMarking} />}
      />
      {state.status === "ready" ? (
        <Pages pdf={state.document} document={document} userName={userName} marking={marking} />
      ) : state.status === "loading" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 border-t border-border bg-page p-8">
          <p className="flex items-center gap-2 text-small text-ink-3" aria-live="polite">
            <LoaderCircle
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            Opening the PDF…
          </p>
        </div>
      ) : (
        <div
          role="alert"
          className="flex flex-1 flex-col items-center justify-center gap-3 border-t border-border bg-page p-8 text-center"
        >
          <TriangleAlert
            size={24}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-danger-ink"
          />
          <p className="text-body text-ink">Couldn't open {document.filename}.</p>
          <p className="text-small text-ink-3">{state.message}</p>
          <Button variant="secondary" size="small" icon={RotateCw} onClick={retry}>
            Try again
          </Button>
        </div>
      )}
    </section>
  );
}
