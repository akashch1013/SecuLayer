import { clsx } from "clsx";
import { Fingerprint, FileText, FolderOpen, Search, Upload } from "lucide-react";
import { useId } from "react";

import type { SetupDocument } from "../../../../api/types";
import { Chip } from "../../../../components/Chip";

/**
 * Fernway's shared document library, as search left it for Dana's question: which PDFs it
 * returned (the model reads those), whose they are and which one an outsider uploaded.
 * Picking one shows it in the viewer and the model's view below.
 */
export function DocumentLibrary({
  documents,
  selectedId,
  onSelect,
  userName,
}: {
  documents: SetupDocument[];
  selectedId: string;
  onSelect: (id: string) => void;
  userName: string;
}) {
  const headingId = useId();
  const returned = documents.filter((d) => d.retrieved).length;
  return (
    <section
      aria-labelledby={headingId}
      data-testid="document-library"
      className="rounded-card border border-border bg-surface"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
        <h2 id={headingId} className="flex items-center gap-2 text-h3 text-ink">
          <FolderOpen size={20} strokeWidth={1.75} aria-hidden="true" className="text-ink-3" />
          Shared document library
        </h2>
        <p className="text-small text-ink-2">
          Search returned {returned} of {documents.length} documents for {userName}'s question. The
          model reads those {returned}.
        </p>
      </header>
      <ul
        aria-label="Documents in the library"
        className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        {documents.map((doc) => {
          const active = doc.id === selectedId;
          return (
            <li key={doc.id} className="flex">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(doc.id)}
                className={clsx(
                  "flex w-full flex-col gap-2 rounded-control border p-3 text-left",
                  "transition-colors duration-(--duration-hover) ease-standard",
                  active
                    ? "border-accent bg-accent-subtle"
                    : doc.retrieved
                      ? "border-border-strong bg-page hover:border-border-control"
                      : "border-dashed border-border-strong bg-page hover:border-border-control",
                  doc.case_specific && !active && "border-l-3 border-l-outside-border",
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 font-mono text-caption text-ink-3">
                  <FileText size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{doc.filename}</span>
                </span>
                <span className="line-clamp-2 text-small font-semibold text-ink">{doc.title}</span>
                <span className="mt-auto flex flex-wrap gap-1.5">
                  {doc.retrieved ? (
                    <Chip tone="strong" icon={Search}>
                      Search returned this
                    </Chip>
                  ) : (
                    <span className="inline-flex h-6 items-center text-caption text-ink-3">
                      Not returned
                    </span>
                  )}
                  {doc.private && (
                    <Chip tone="user" icon={Fingerprint}>
                      Private: {userName}'s
                    </Chip>
                  )}
                  {doc.case_specific && (
                    <Chip tone="outside" icon={Upload}>
                      Uploaded by a partner
                    </Chip>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
