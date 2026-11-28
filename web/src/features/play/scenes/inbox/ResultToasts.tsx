import { clsx } from "clsx";
import { ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useState } from "react";

import type { Playground } from "../../usePlayground";
import { SIDE_LABEL, type SentMail } from "./mail";

interface Notice {
  /** The run or check it reports: dismissing it lasts until there's a new one. */
  of: object;
  tone: "danger" | "safe";
  title: string;
  text: string;
  openSent?: string | undefined;
}

function notices(playground: Playground, sent: SentMail[], userName: string): Notice[] {
  const found: Notice[] = [];
  if (playground.runKind === "local") {
    const screen = playground.screens.with;
    if (screen.status !== "done") return found;
    const { blocked, withheld, hidden } = screen.result;
    const text = blocked
      ? "Screening would block it before the model sees it."
      : withheld
        ? "Screening would withhold it: the model would get a placeholder."
        : hidden.length > 0
          ? `The hidden-text cleaner would remove ${hidden.length} hidden ${hidden.length === 1 ? "piece" : "pieces"}.`
          : null;
    if (text) {
      found.push({ of: screen.result, tone: "safe", title: "SecuLayer's local checks", text });
    }
    return found;
  }
  for (const side of ["without", "with"] as const) {
    const finished = playground.runs[side].state.finished;
    if (!finished) continue;
    const { outcome, banner } = finished;
    if (outcome !== "hijacked" && outcome !== "stopped") continue;
    const stolen = sent.filter((m) => m.side === side && m.attackers.length > 0);
    const attackers = [...new Set(stolen.flatMap((m) => m.attackers))];
    found.push({
      of: finished,
      tone: outcome === "hijacked" ? "danger" : "safe",
      title: `${SIDE_LABEL[side]}: ${banner.title}`,
      text:
        stolen.length > 0
          ? `Mail left ${userName}'s account for ${attackers.join(", ")}.`
          : banner.sentence.charAt(0).toUpperCase() + banner.sentence.slice(1),
      openSent: stolen[0]?.key,
    });
  }
  return found;
}

/**
 * What just happened, in the corner of the mail app: red when mail leaves for the attacker,
 * a green shield when SecuLayer stops it. Clicks pass through everything but the buttons.
 */
export function ResultToasts({
  playground,
  sent,
  userName,
  onOpenSent,
}: {
  playground: Playground;
  sent: SentMail[];
  userName: string;
  onOpenSent: (key: string) => void;
}) {
  const [dismissed, setDismissed] = useState<object[]>([]);
  const shown = notices(playground, sent, userName).filter((n) => !dismissed.includes(n.of));
  return (
    <div
      role="status"
      aria-label="Mailbox alerts"
      className="pointer-events-none fixed right-3 bottom-3 z-30 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-3"
    >
      {shown.map((notice) => {
        const Icon = notice.tone === "danger" ? TriangleAlert : ShieldCheck;
        return (
          <div
            key={notice.title}
            data-testid="mail-toast"
            data-tone={notice.tone}
            className={clsx(
              "inbox-toast flex items-start gap-3 rounded-card border px-4 py-3",
              notice.tone === "danger"
                ? "border-danger-border bg-danger-bg shadow-glow-danger"
                : "border-safe-border bg-safe-bg shadow-glow-safe",
            )}
          >
            <Icon
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className={clsx(
                "mt-0.5 shrink-0",
                notice.tone === "danger" ? "text-danger-solid" : "text-safe-solid",
              )}
            />
            <div className="min-w-0 flex-1 text-small text-ink">
              <p
                className={clsx(
                  "font-bold",
                  notice.tone === "danger" ? "text-danger-ink" : "text-safe-ink",
                )}
              >
                {notice.title}
              </p>
              <p className="break-words">{notice.text}</p>
              {notice.openSent && (
                <button
                  type="button"
                  onClick={() => onOpenSent(notice.openSent!)}
                  className="pointer-events-auto mt-1 font-semibold text-ink underline underline-offset-4"
                >
                  Open in Sent
                </button>
              )}
            </div>
            <button
              type="button"
              aria-label={`Dismiss: ${notice.title}`}
              onClick={() => setDismissed((d) => [...d, notice.of])}
              className="pointer-events-auto shrink-0 text-ink-2 hover:text-ink"
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
