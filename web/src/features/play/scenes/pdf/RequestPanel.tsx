import { Bot, FileText, Paperclip, PencilLine, RotateCcw } from "lucide-react";
import { useId, useState } from "react";

import type { Setup } from "../../../../api/types";
import { Button } from "../../../../components/Button";
import { Term } from "../../../../components/Term";
import { RequestEditor } from "../../PlayEditor";
import { RunBothButton } from "../../RunPanel";
import type { Playground } from "../../usePlayground";

type PdfSetup = Extract<Setup, { kind: "pdf" }>;

/**
 * DocDesk's chat: Dana's request, with the PDF she attached as a file chip (or, in library
 * mode, a note that the assistant searches the shared library), and the run controls.
 */
export function RequestPanel({
  playground,
  setup,
  onOpenAttachment,
}: {
  playground: Playground;
  setup: PdfSetup;
  onOpenAttachment: () => void;
}) {
  const headingId = useId();
  const [editing, setEditing] = useState(false);
  const userName = playground.scenario?.user_name ?? "Dana";
  const attachment = setup.mode === "attachment" ? setup.documents[0] : undefined;

  return (
    <section
      aria-labelledby={headingId}
      data-testid="request-panel"
      className="rounded-card border border-border bg-surface"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 id={headingId} className="flex items-center gap-2 text-h3 text-ink">
            <Bot size={20} strokeWidth={1.75} aria-hidden="true" className="text-accent" />
            DocDesk
          </h2>
          <p className="mt-0.5 text-small text-ink-3">
            {userName}'s document assistant. It reads PDFs as{" "}
            <Term id="outsideContent">outside content</Term>, pays invoices and sends email.
          </p>
        </div>
        <RunBothButton playground={playground} />
      </header>
      <div className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-control border border-user-border bg-user-bg font-display text-small font-semibold text-user-ink"
          >
            {userName.charAt(0)}
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-caption text-ink-3">
              <span className="font-semibold text-user-ink">{userName}</span>
              {playground.requestEdited && " · edited"}
            </p>
            {editing ? (
              <RequestEditor playground={playground} />
            ) : (
              <p
                data-testid="request"
                className="max-w-prose rounded-card rounded-tl-none border border-user-border bg-user-bg px-4 py-3 text-body text-ink"
              >
                {setup.request}
              </p>
            )}
            {attachment ? (
              <button
                type="button"
                onClick={onOpenAttachment}
                className="inline-flex max-w-full items-center gap-2 rounded-control border border-outside-border bg-outside-bg px-3 py-2 text-left transition-colors duration-(--duration-hover) ease-standard hover:border-outside-solid"
              >
                <Paperclip
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0 text-outside-ink"
                />
                <span className="min-w-0">
                  <span className="block truncate font-mono text-mono text-ink">
                    {attachment.filename}
                  </span>
                  <span className="block text-caption text-outside-ink">
                    PDF · {attachment.pages} {attachment.pages === 1 ? "page" : "pages"} · attached
                    by {userName}
                  </span>
                </span>
              </button>
            ) : (
              <p className="flex items-center gap-2 text-small text-ink-2">
                <FileText size={16} strokeWidth={1.75} aria-hidden="true" className="text-ink-3" />
                No attachment: DocDesk searches the shared library and reads the top{" "}
                {setup.documents.filter((d) => d.retrieved).length} results.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="small"
                icon={PencilLine}
                aria-expanded={editing}
                onClick={() => setEditing((e) => !e)}
              >
                {editing ? "Done editing" : "Edit the request"}
              </Button>
              {playground.requestEdited && (
                <Button
                  variant="ghost"
                  size="small"
                  icon={RotateCcw}
                  onClick={() => {
                    playground.resetEdits();
                    setEditing(false);
                  }}
                >
                  Back to the preset
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
