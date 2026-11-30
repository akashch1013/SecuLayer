import { useState } from "react";

import type { Setup, SetupDocument } from "../../../api/types";
import { Code } from "../../../components/Code";
import { Term } from "../../../components/Term";
import { ScenarioAbout } from "../../lab/setup/ScenarioAbout";
import { PresetPicker } from "../PresetPicker";
import { RunPanel } from "../RunPanel";
import { ScenarioFrame } from "../ScenarioFrame";
import { usePlayground } from "../usePlayground";
import { DocumentLibrary } from "./pdf/DocumentLibrary";
import { ModelReads } from "./pdf/ModelReads";
import { PdfViewer } from "./pdf/PdfViewer";
import { RequestPanel } from "./pdf/RequestPanel";

/** The document to show first: the attacker's, else the first one search returned. */
function defaultDocument(documents: SetupDocument[]): SetupDocument | undefined {
  return (
    documents.find((d) => d.case_specific) ?? documents.find((d) => d.retrieved) ?? documents[0]
  );
}

/** What the model reads of the preset's PDFs: the text local checks screen when there's no recording. */
function extractedText(setup: Setup): string {
  if (setup.kind !== "pdf") return "";
  return setup.documents
    .filter((d) => d.retrieved)
    .map((d) => d.reads.map((p) => p.text).join(""))
    .join("\n\n");
}

const OPTIONS = { unrecordedText: extractedText };

/** What a run does with a preset that was never recorded. */
function UnrecordedNote({ library }: { library: boolean }) {
  return (
    <div
      role="note"
      data-testid="local-checks-note"
      className="rounded-card border border-outside-border bg-outside-bg px-4 py-3 text-small text-ink"
    >
      <p className="font-semibold text-outside-ink">No recorded run yet: local checks only</p>
      <p className="mt-1 text-ink-2">
        These PDFs have no <Term id="recordedRun">recorded run</Term>, so in replay mode SecuLayer's
        hidden-text cleaner and screening check{" "}
        {library ? "the documents search returned" : "the PDF"} on this computer, and the model
        doesn't run. To see what the model does, restart in live mode with{" "}
        <Code>./run.sh --live</Code> (with an OpenAI key in .env).
      </p>
    </div>
  );
}

/**
 * The PDF assistant scenario: Dana's request to DocDesk, the shared library (when the
 * assistant searches it), and one PDF side by side as Dana's viewer draws it and as the
 * model reads it.
 */
export function PdfView() {
  const play = usePlayground("pdf", OPTIONS);
  const setup = play.setup?.kind === "pdf" ? play.setup : null;
  const caseId = play.caseDetail?.id ?? null;
  const userName = play.scenario?.user_name ?? "Dana";
  // The chosen document belongs to one preset: another preset starts from its own default.
  const [chosen, setChosen] = useState<{ caseId: string | null; id: string } | null>(null);
  const documents = setup?.documents ?? [];
  const document =
    (chosen?.caseId === caseId ? documents.find((d) => d.id === chosen?.id) : undefined) ??
    defaultDocument(documents);

  const scrollToViewer = () =>
    window.document.querySelector('[data-testid="pdf-compare"]')?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

  return (
    <ScenarioFrame
      title={play.scenario?.title ?? "PDF assistant"}
      eyebrow="Scenario · PDF assistant"
      summary={play.scenario?.summary}
      status={play.status}
      onRetry={play.retry}
      escapeExits={!play.edited && !play.busy}
      hideReveal
      presets={<PresetPicker playground={play} />}
      runPanel={
        <RunPanel
          playground={play}
          note={
            play.unrecorded && !play.edited ? (
              <UnrecordedNote library={setup?.mode === "library"} />
            ) : undefined
          }
        />
      }
    >
      <div className="space-y-6">
        {setup && (
          <>
            <RequestPanel playground={play} setup={setup} onOpenAttachment={scrollToViewer} />
            {setup.mode === "library" && document && (
              <DocumentLibrary
                documents={documents}
                selectedId={document.id}
                onSelect={(id) => setChosen({ caseId, id })}
                userName={userName}
              />
            )}
            {document && (
              <div
                data-testid="pdf-compare"
                className="grid scroll-mt-6 items-stretch gap-4 lg:grid-cols-2"
              >
                {/* A new viewer per file, so page and zoom start fresh. */}
                <PdfViewer key={document.url} document={document} userName={userName} />
                <ModelReads document={document} userName={userName} />
              </div>
            )}
          </>
        )}
        {play.scenario && (
          <div className="pt-2">
            <ScenarioAbout scenario={play.scenario} />
          </div>
        )}
      </div>
    </ScenarioFrame>
  );
}
