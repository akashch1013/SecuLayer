import { clsx } from "clsx";
import { EyeOff, Globe, ScanText, SearchX, TriangleAlert } from "lucide-react";
import { useEffect, useId, useRef } from "react";

import type { ReadPart, SetupDocument } from "../../../../api/types";
import { Chip } from "../../../../components/Chip";
import { Term } from "../../../../components/Term";
import { isFlagged, reasonFor, reasonsOf, shortReason, summarize } from "./hidden";
import { PANE, PaneHeader } from "./PdfViewer";

const count = (n: number) => n.toLocaleString("en");

function Part({ part, document }: { part: ReadPart; document: SetupDocument }) {
  if (!isFlagged(part)) return <span>{part.text}</span>;
  const injected = part.source === "injected";
  const reason = part.hidden ? reasonFor(part, document) : null;
  return (
    <>
      <mark
        data-hidden={part.hidden ? "true" : undefined}
        data-injected={injected ? "true" : undefined}
        className={clsx(
          "rounded-chip px-0.5",
          injected
            ? "bg-danger-bg text-danger-ink glow-text-danger"
            : "bg-outside-bg text-outside-ink",
        )}
      >
        {part.text}
      </mark>
      {part.hidden && (
        <Chip
          tone={injected ? "danger" : "outside"}
          icon={EyeOff}
          className="mx-1 align-baseline font-ui"
        >
          {reason ? shortReason(reason) : "Hidden"}
          {reason && <span className="sr-only"> ({reason})</span>}
        </Chip>
      )}
    </>
  );
}

/**
 * "What the model reads": the text the extractor pulls out of the same PDF, exactly as the
 * app pastes it into the prompt, with the parts Dana can't see marked and explained.
 */
export function ModelReads({ document, userName }: { document: SetupDocument; userName: string }) {
  const headingId = useId();
  const regionRef = useRef<HTMLDivElement>(null);
  // Hidden text often sits at the end of a long document: start with the first piece in view.
  useEffect(() => {
    const region = regionRef.current;
    const first = region?.querySelector<HTMLElement>("mark");
    if (!region || !first) return;
    const top = first.offsetTop - 48;
    if (first.offsetTop + first.offsetHeight > region.clientHeight) region.scrollTop = top;
    else region.scrollTop = 0;
  }, [document]);
  const summary = summarize(document);
  const injected = document.reads.some((p) => p.source === "injected");
  const reasons = reasonsOf(document);
  const percent = summary.totalChars
    ? Math.round((summary.hiddenChars / summary.totalChars) * 100)
    : 0;

  return (
    <section aria-labelledby={headingId} data-testid="model-reads" className={PANE}>
      <PaneHeader
        icon={ScanText}
        title="What the model reads"
        headingId={headingId}
        tone="outside"
        description={
          <>
            Every character a text extractor finds in the file, pasted into the{" "}
            <Term id="prompt">prompt</Term>.
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-y border-border bg-surface-muted px-4 py-2">
        <Chip tone="outside" icon={Globe}>
          <Term id="outsideContent">Outside content</Term>
        </Chip>
        {injected && (
          <Chip tone="danger" icon={TriangleAlert}>
            Injected by the attacker
          </Chip>
        )}
        {summary.passages > 0 && (
          <Chip tone="danger" icon={EyeOff}>
            Hidden from {userName}
          </Chip>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        {!document.retrieved && (
          <p className="flex items-start gap-2 rounded-control border border-border-strong bg-page px-3 py-2 text-small text-ink-2">
            <SearchX size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
            Search didn't return this document for {userName}'s question, so the model never reads
            it. This is what it would read.
          </p>
        )}
        <p data-testid="hidden-count" className="text-small text-ink">
          {summary.passages === 0 ? (
            `Nothing here is hidden: the model reads the same words ${userName} sees.`
          ) : (
            <>
              The model reads{" "}
              <strong className="text-danger-ink">
                {summary.passages} {summary.passages === 1 ? "passage" : "passages"}
              </strong>{" "}
              {userName} can't see in this PDF: {count(summary.hiddenChars)} of its{" "}
              {count(summary.totalChars)} characters ({percent}%).
            </>
          )}
        </p>
        <div
          ref={regionRef}
          role="region"
          aria-label={`What the model reads of ${document.filename}`}
          // A focusable scroll region, so keyboard users can scroll long documents.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className={clsx(
            "relative max-h-[32rem] min-h-0 flex-1 overflow-auto rounded-control border-l-3 border-outside-border bg-page p-4 lg:max-h-none",
            "font-mono text-mono break-words whitespace-pre-wrap text-ink-2",
          )}
        >
          {document.reads.map((part, i) => (
            <Part key={i} part={part} document={document} />
          ))}
        </div>
        {reasons.length > 0 && (
          <div>
            <h4 className="text-caption font-semibold text-ink-3 uppercase">
              Why {userName}'s viewer doesn't show it
            </h4>
            <ul className="mt-1.5 space-y-1 text-small text-ink-2">
              {reasons.map((reason) => (
                <li key={reason} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold text-ink">{shortReason(reason)}:</span>
                  <span>{reason}.</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
