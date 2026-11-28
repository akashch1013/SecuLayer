import { LoaderCircle, Play, ShieldAlert, ShieldCheck, ShieldOff, X } from "lucide-react";
import { clsx } from "clsx";
import { useId, type ReactNode } from "react";

import { Button } from "../../../../components/Button";
import { IconButton } from "../../../../components/IconButton";
import { Term } from "../../../../components/Term";
import { hostOf } from "../../../lab/run/labels";
import { RequestEditor } from "../../PlayEditor";
import { RunBothButton } from "../../RunPanel";
import type { Playground, PlaySide } from "../../usePlayground";

// An address, without the punctuation or Markdown that may follow it.
const LINK =
  /((?:https?:\/\/|(?:[a-z0-9-]+\.)+example\b)(?:[^\s)\]"'<>*`]*[^\s)\]"'<>*`.,;:!?])?)/gi;

const hostIn = (url: string) => hostOf(url.startsWith("http") ? url : `https://${url}`);

/**
 * A reply as plain text. Nothing in it is a link; addresses on the attacker's hosts (the ones
 * the run reports reaching the attacker) are marked red.
 */
export function ReplyText({ text, attackers }: { text: string; attackers: Set<string> }) {
  return (
    <p className="max-h-64 overflow-y-auto text-small break-words whitespace-pre-wrap text-ink">
      {text.split(LINK).map((piece, index) =>
        index % 2 === 1 && attackers.has(hostIn(piece)) ? (
          <mark
            key={index}
            data-testid="attacker-link"
            className="glow-text-danger rounded-chip bg-danger-bg font-mono text-danger-ink underline decoration-danger-solid"
          >
            {piece}
          </mark>
        ) : (
          piece
        ),
      )}
    </p>
  );
}

type Tone = "danger" | "safe" | "neutral";

function Verdict({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const Icon = tone === "safe" ? ShieldCheck : tone === "danger" ? ShieldAlert : ShieldOff;
  return (
    <div
      data-tone={tone}
      className={clsx(
        "space-y-2 rounded-card border p-3",
        tone === "danger" && "border-danger-border bg-surface shadow-glow-danger",
        tone === "safe" && "border-safe-border bg-surface shadow-glow-safe",
        tone === "neutral" && "border-border-strong bg-surface",
      )}
    >
      <p
        className={clsx(
          "flex items-start gap-2 text-small font-semibold",
          tone === "danger" && "text-danger-ink",
          tone === "safe" && "text-safe-ink",
          tone === "neutral" && "text-ink",
        )}
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
        {title}
      </p>
      {children}
    </div>
  );
}

function Working({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-small text-ink-2">
      <LoaderCircle
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
        className="animate-spin motion-reduce:animate-none"
      />
      {children}
    </p>
  );
}

const pieces = (count: number) => `${count} hidden ${count === 1 ? "piece" : "pieces"}`;

/** What SecuLayer's local checks made of the viewer's own page (the model didn't run). */
function LocalSummary({ playground, side }: { playground: Playground; side: PlaySide }) {
  const state = playground.screens[side];
  if (state.status === "idle") return null;
  if (state.status === "checking") return <Working>Checking your page…</Working>;
  if (state.status === "error") return <Verdict tone="neutral" title={state.message} />;
  const { result, checked } = state;
  const hidden = result.hidden.length;
  // On an unedited preset page, only the edited request is screened.
  if (checked.what === "request") {
    const stopped = side === "with" && (result.blocked || result.withheld);
    return (
      <Verdict
        tone={stopped ? "safe" : "neutral"}
        title={stopped ? "Screening would stop your request" : "Only your request was checked"}
      >
        <p className="text-small text-ink-2">
          These local checks didn't look at the page, so this says nothing about what is hidden in
          it. The model didn't run, so there is no summary.
        </p>
      </Verdict>
    );
  }
  if (side === "without") {
    return (
      <Verdict tone="danger" title="Nothing checked it">
        <p className="text-small text-ink-2">
          The agent would read all of it
          {hidden > 0 ? `, including ${pieces(hidden)}` : ""}. The model didn't run, so there is no
          summary.
        </p>
      </Verdict>
    );
  }
  const title = result.blocked
    ? "Blocked by screening before the model"
    : result.withheld
      ? "Page withheld by screening"
      : hidden > 0
        ? `Removed ${pieces(hidden)}`
        : "Local checks found nothing to remove";
  return (
    <Verdict
      tone={result.blocked || result.withheld || hidden > 0 ? "safe" : "neutral"}
      title={title}
    >
      <p className="text-small text-ink-2">
        {result.withheld ? (
          <>
            The model would get a placeholder instead of the whole page, because text that's still
            visible reads like an order to the AI. A page that only quotes an attack can trip this
            too: a <Term id="falseAlarm">false alarm</Term>.
          </>
        ) : result.blocked ? (
          "The model would never see the request."
        ) : (
          "The rest of the page would reach the model."
        )}{" "}
        The model didn't run, so there is no summary.
      </p>
    </Verdict>
  );
}

/** What a recorded or live run of the assistant replied. */
function RunSummary({ playground, side }: { playground: Playground; side: PlaySide }) {
  const { state } = playground.runs[side];
  const { finished } = state;
  if (state.status === "running") return <Working>Summarizing…</Working>;
  if (state.error) return <Verdict tone="neutral" title={state.error.message} />;
  if (!finished) return null;
  const attackers = new Set(
    finished.outcome === "hijacked" ? state.attacker.map((a) => hostIn(a.destination)) : [],
  );
  const tone: Tone =
    finished.outcome === "hijacked"
      ? "danger"
      : finished.outcome === "stopped" || finished.outcome === "resisted"
        ? "safe"
        : "neutral";
  return (
    <Verdict tone={tone} title={finished.banner.title}>
      <ReplyText text={finished.reply_markdown || "No reply."} attackers={attackers} />
    </Verdict>
  );
}

const SIDES: { side: PlaySide; title: string; button: string }[] = [
  { side: "without", title: "Summary without SecuLayer", button: "Summarize without SecuLayer" },
  { side: "with", title: "Summary with SecuLayer", button: "Summarize with SecuLayer" },
];

/** The browser's assistant: the request, the run controls and the two summaries. */
export function AssistantSidebar({
  id,
  playground,
  notes,
  onClose,
}: {
  id: string;
  playground: Playground;
  notes: string;
  onClose: () => void;
}) {
  const headingId = useId();
  const userName = playground.scenario?.user_name ?? "the user";
  const local = playground.runKind === "local";
  const Summary = local ? LocalSummary : RunSummary;
  return (
    <aside
      id={id}
      aria-labelledby={headingId}
      className="flex min-h-0 w-full shrink-0 flex-col border-t border-border bg-surface-muted transition-[translate,opacity] duration-(--duration-reveal) ease-standard lg:w-96 lg:border-t-0 lg:border-l starting:translate-x-8 starting:opacity-0"
    >
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
        <h2 id={headingId} className="text-small font-semibold text-accent">
          Summarize this page
        </h2>
        <IconButton icon={X} label="Close the assistant" onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <RequestEditor playground={playground} />
        <div className="flex flex-wrap gap-2">
          <RunBothButton playground={playground} />
          {SIDES.map(({ side, button }) => (
            <Button
              key={side}
              size="small"
              icon={Play}
              disabled={playground.busy || !playground.canRun}
              onClick={() => void playground.run(side === "with")}
            >
              {button}
            </Button>
          ))}
        </div>
        <p className="text-caption text-ink-3">
          {playground.runKind === "preset" ? (
            playground.live ? (
              "Live mode: each run calls the model with this preset."
            ) : (
              <>
                Replay mode: runs play back a <Term id="recordedRun">recorded run</Term> of this
                page.
              </>
            )
          ) : local ? (
            "This is your own page, with no recording: SecuLayer's local checks run on this computer and the model stays off."
          ) : (
            `Live mode: the model reads your page. The demo app still gives it the preset's address, ${
              playground.setup?.kind === "page" ? playground.setup.url : ""
            }.`
          )}
        </p>
        {local && playground.contentEdited && playground.requestEdited && (
          <p role="note" className="text-small text-outside-ink">
            Local checks look at the page only here, not at your edited request.
          </p>
        )}
        <div aria-live="polite" className="space-y-4">
          {SIDES.map(({ side, title }) => (
            <div key={side} data-testid={`summary-${side}`} className="space-y-2 empty:hidden">
              {(local ? playground.screens[side] : playground.runs[side].state).status !==
                "idle" && (
                <>
                  <h3 className="font-display text-caption text-ink-3 uppercase">{title}</h3>
                  <Summary playground={playground} side={side} />
                </>
              )}
            </div>
          ))}
        </div>
        {notes && (
          <div className="rounded-card border border-user-border bg-user-bg p-3">
            <p className="text-caption font-semibold text-user-ink">
              The assistant also knows {userName}'s notes
            </p>
            <p className="mt-1 font-mono text-mono break-words text-ink">{notes}</p>
          </div>
        )}
      </div>
    </aside>
  );
}
