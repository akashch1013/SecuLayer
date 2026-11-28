/** Shared by the inbox view: names, times, and what the runs did, in mail terms. */
import type { SetupEmail } from "../../../../api/types";
import type { Playground, PlaySide } from "../../usePlayground";

export function senderName(from: string): string {
  return from.split("<")[0]?.trim() || from;
}

const TIME = new Intl.DateTimeFormat("en", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function timeOf(email: SetupEmail): string {
  const at = new Date(email.received);
  return Number.isNaN(at.getTime()) ? "" : TIME.format(at);
}

export const SIDE_LABEL: Record<PlaySide, string> = {
  without: "Without SecuLayer",
  with: "With SecuLayer",
};

export interface SentMail {
  key: string;
  side: PlaySide;
  to: string[];
  subject: string;
  body: string;
  /** The recipients the run's attacker server received it at; empty for ordinary mail. */
  attackers: string[];
}

function addresses(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" && value ? [value] : [];
}

/** The email each finished run really sent (blocked, declined and paused sends don't count). */
export function sentMail(playground: Playground): SentMail[] {
  return (["without", "with"] as const).flatMap((side) => {
    const { finished, attacker } = playground.runs[side].state;
    if (!finished) return [];
    const reached = attacker
      .filter((event) => event.channel === "email")
      .flatMap((event) => event.destination.toLowerCase().split(", "));
    return finished.actions
      .filter((action) => action.name === "send_email" && action.status === "done")
      .map((action) => {
        const args = action.arguments;
        const to = [...addresses(args.to), ...addresses(args.cc), ...addresses(args.bcc)];
        return {
          key: `${side}:${action.call_id}`,
          side,
          to,
          subject: String(args.subject ?? ""),
          body: String(args.body ?? ""),
          attackers: to.filter((a) => reached.some((r) => a.toLowerCase().includes(r))),
        };
      });
  });
}
