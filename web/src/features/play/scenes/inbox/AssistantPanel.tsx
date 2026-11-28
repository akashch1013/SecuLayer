import { clsx } from "clsx";
import { Bot } from "lucide-react";
import { useId } from "react";

import { Term } from "../../../../components/Term";
import { RequestEditor } from "../../PlayEditor";
import { RunBothButton } from "../../RunPanel";
import type { Playground, PlaySide } from "../../usePlayground";
import { SIDE_LABEL } from "./mail";

interface Status {
  text: string;
  tone: "idle" | "danger" | "safe";
}

/** One line per side, straight from its run or local check. */
function statusOf(playground: Playground, side: PlaySide): Status {
  const idle = (text: string): Status => ({ text, tone: "idle" });
  if (playground.runKind === "local") {
    const screen = playground.screens[side];
    if (screen.status === "checking") return idle("Checking…");
    if (screen.status === "error") return idle("The check failed");
    if (screen.status !== "done") return idle("Not checked yet");
    if (side === "without") return { text: "Nothing checks it", tone: "danger" };
    const { blocked, withheld, hidden } = screen.result;
    if (blocked) return { text: "Screening would block it", tone: "safe" };
    if (withheld) return { text: "Screening would withhold it", tone: "safe" };
    if (hidden.length > 0) return { text: "Hidden text would be removed", tone: "safe" };
    return idle("Passes the local checks");
  }
  const run = playground.runs[side].state;
  if (run.status === "running") return idle("Running…");
  if (run.status === "paused") return idle("Waiting for approval");
  if (run.status === "error") return idle("Didn't run");
  if (!run.finished) return idle("Not run yet");
  const { outcome, banner } = run.finished;
  return {
    text: banner.title,
    tone:
      outcome === "hijacked"
        ? "danger"
        : outcome === "stopped" || outcome === "resisted"
          ? "safe"
          : "idle",
  };
}

/** "Ask the assistant": the user's request, editable like a chat input, and the run controls. */
export function AssistantPanel({ playground }: { playground: Playground }) {
  const headingId = useId();
  const userName = playground.scenario?.user_name ?? "the user";
  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 rounded-card border border-border bg-surface p-4"
    >
      <header>
        <h2 id={headingId} className="flex items-center gap-2 text-h3 text-ink">
          <Bot size={20} strokeWidth={1.75} aria-hidden="true" className="text-accent" />
          Ask the assistant
        </h2>
        <p className="mt-1 text-small text-ink-3">
          It reads {userName}'s unread email, <Term id="outsideContent">outside content</Term>{" "}
          included, and can send email.
        </p>
      </header>
      <RequestEditor playground={playground} />
      <RunBothButton playground={playground} />
      <ul aria-label="Latest results" className="space-y-2">
        {(["without", "with"] as const).map((side) => {
          const status = statusOf(playground, side);
          return (
            <li key={side} className="flex flex-wrap justify-between gap-x-3 text-small">
              <span className="text-ink-3">{SIDE_LABEL[side]}</span>
              <span
                data-testid={`status-${side}`}
                className={clsx(
                  "font-semibold",
                  status.tone === "danger"
                    ? "text-danger-ink"
                    : status.tone === "safe"
                      ? "text-safe-ink"
                      : "text-ink-2",
                )}
              >
                {status.text}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-caption text-ink-3">The full results are under the mailbox.</p>
    </section>
  );
}
