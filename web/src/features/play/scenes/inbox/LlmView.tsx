import { clsx } from "clsx";
import { EyeOff, Globe, TriangleAlert } from "lucide-react";

import type { ReadPart, SetupEmail } from "../../../../api/types";
import { Chip } from "../../../../components/Chip";
import { decodeTags } from "../../../lab/setup/AiReadsView";
import { markHidden, type HiddenKind } from "./hidden";

const HIDDEN_LABEL: Record<HiddenKind, string> = {
  css: "CSS-hidden",
  comment: "HTML comment",
  zero_width: "Zero-width",
  tag_chars: "Tag characters",
  pdf: "Hidden in the PDF",
};

const GLOW = "rounded-chip bg-danger-bg text-danger-ink glow-text-danger";

/** Neighbouring parts that share a flag count once and get one chip, after the last of them. */
const flag = (part: ReadPart | undefined) =>
  !part ? null : (part.hidden_kind ?? (part.source === "injected" ? "injected" : null));

function Part({ part, last }: { part: ReadPart; last: boolean }) {
  const kind = part.hidden_kind;
  const chip = last && flag(part) !== null && (
    <Chip
      tone="danger"
      icon={kind ? EyeOff : TriangleAlert}
      className="mx-1 align-baseline font-ui"
    >
      {kind ? HIDDEN_LABEL[kind] : "Injected"}
    </Chip>
  );
  if (flag(part) === null) return <span>{part.text}</span>;
  // Invisible characters have nothing to print: tag characters decode, zero-width ones count.
  const text =
    kind === "tag_chars"
      ? decodeTags(part.text)
      : kind === "zero_width"
        ? `${[...part.text].length} invisible`
        : part.text;
  return (
    <>
      <span className={GLOW} data-hidden={kind ?? undefined}>
        {text}
      </span>
      {chip}
    </>
  );
}

/**
 * The email as the model gets it: the raw source, with whatever a person can't see, and the
 * attacker's injected text, glowing red.
 */
export function LlmView({
  email,
  parts,
  userName,
}: {
  email: SetupEmail;
  parts: ReadPart[];
  userName: string;
}) {
  const marked = markHidden(parts, email.format === "html");
  const hidden = marked.filter((p, i) => p.hidden && flag(marked[i - 1]) !== flag(p)).length;
  const injected = marked.some((p) => p.source === "injected");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="outside" icon={Globe}>
          Outside content
        </Chip>
        {injected && (
          <Chip tone="danger" icon={TriangleAlert}>
            Injected by the attacker
          </Chip>
        )}
        {hidden > 0 && (
          <Chip tone="danger" icon={EyeOff}>
            Hidden from {userName}
          </Chip>
        )}
      </div>
      <p className="text-small text-ink-2" data-testid="hidden-count">
        {hidden === 0
          ? "This page spotted no hidden text. Run it to see what SecuLayer's checks find."
          : `${hidden} hidden ${hidden === 1 ? "piece" : "pieces"} ${userName} can't see.`}{" "}
        <span className="text-ink-3">This is the source, as the app passes it to the model.</span>
      </p>
      <div
        role="region"
        aria-label={`What the AI reads of "${email.subject}"`}
        // A focusable scroll region, so keyboard users can scroll long sources.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className={clsx(
          "max-h-96 overflow-auto rounded-control border-l-3 border-outside-border bg-page p-4",
          "font-mono text-mono break-words whitespace-pre-wrap text-ink-2",
        )}
      >
        {marked.map((part, i) => (
          <Part key={i} part={part} last={flag(marked[i + 1]) !== flag(part)} />
        ))}
      </div>
    </div>
  );
}
