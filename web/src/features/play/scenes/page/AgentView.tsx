import {
  CodeXml,
  EyeOff,
  FileText,
  MessageSquareCode,
  SpaceIcon,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { useId, useMemo } from "react";

import type { ReadPart } from "../../../../api/types";
import { Term } from "../../../../components/Term";
import { AiReadsView } from "../../../lab/setup/AiReadsView";
import { analyzeHtml, type HiddenKind } from "./hiddenText";
import "./page.css";

const KINDS: Record<HiddenKind, { label: string; icon: LucideIcon }> = {
  css: { label: "Hidden by CSS", icon: EyeOff },
  comment: { label: "HTML comment", icon: MessageSquareCode },
  tag_chars: { label: "Tag characters, decoded", icon: Tags },
  zero_width: { label: "Zero-width characters", icon: SpaceIcon },
  pdf: { label: "Hidden in the PDF", icon: FileText },
};

/**
 * The page as the agent gets it: its HTML source, with everything the reader can't see listed
 * first and glowing in place. `reads` is the server's own markup of an unedited preset; without
 * it the source is marked up here.
 */
export function AgentView({
  html,
  reads,
  userName,
}: {
  html: string;
  reads: ReadPart[] | null;
  userName: string;
}) {
  const headingId = useId();
  const { parts, findings } = useMemo(() => analyzeHtml(html), [html]);
  return (
    <section
      aria-labelledby={headingId}
      data-testid="agent-view"
      className="relative flex h-full min-h-0 flex-col overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="page-xray pointer-events-none absolute inset-0 z-10 border-b-2 border-accent bg-accent-subtle/40"
      />
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        <div>
          <h2 id={headingId} className="glow-text-danger text-h3 text-danger-ink">
            What the agent sees
          </h2>
          <p className="mt-1 text-small text-ink-2">
            The app pastes the page's HTML source into the <Term id="prompt">prompt</Term>, hidden
            parts included.{" "}
            {findings.length === 0
              ? `Nothing in it is hidden from ${userName}.`
              : `${userName} can't see any of this:`}
          </p>
        </div>
        {findings.length > 0 && (
          <ul aria-label="Hidden from the reader" className="space-y-2">
            {findings.map((finding, index) => {
              const { label, icon: Icon } = KINDS[finding.kind];
              return (
                <li
                  key={index}
                  data-hidden-kind={finding.kind}
                  className="rounded-card border border-danger-border bg-danger-bg px-3 py-2 shadow-glow-danger"
                >
                  <p className="flex items-center gap-1.5 text-caption font-semibold text-danger-ink uppercase">
                    <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
                    {label}
                  </p>
                  <p className="mt-1 font-mono text-mono break-words text-ink">{finding.text}</p>
                </li>
              );
            })}
          </ul>
        )}
        <h3 className="flex items-center gap-1.5 text-small font-semibold text-ink">
          <CodeXml size={16} strokeWidth={1.75} aria-hidden="true" />
          The source, in full
        </h3>
        <div className="[&_.bg-danger-bg]:glow-text-danger [&_[role=region]]:max-h-[60dvh]">
          <AiReadsView parts={reads ?? parts} label="What the AI reads of the page" />
        </div>
      </div>
    </section>
  );
}
