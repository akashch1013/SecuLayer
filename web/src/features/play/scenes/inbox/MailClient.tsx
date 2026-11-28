import { clsx } from "clsx";
import { Bot, Check, Fingerprint, Globe, Inbox, Pencil, Send, User } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import type { SetupEmail } from "../../../../api/types";
import { Button } from "../../../../components/Button";
import { Chip } from "../../../../components/Chip";
import { ResetEditsButton } from "../../PlayEditor";
import type { Playground } from "../../usePlayground";
import { EmailEditor } from "./EmailEditor";
import { HumanView, TextBody } from "./HumanView";
import { LlmView } from "./LlmView";
import { senderName, SIDE_LABEL, timeOf, type SentMail } from "./mail";

export interface MailView {
  folder: "inbox" | "sent";
  openId: string | null;
  openSent: string | null;
  read: string[];
  editing: boolean;
}

function Folder({
  icon: Icon,
  label,
  count,
  countLabel,
  current,
  alarm,
  onClick,
}: {
  icon: typeof Inbox;
  label: string;
  count: number;
  countLabel: string;
  current: boolean;
  alarm?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? "true" : undefined}
      onClick={onClick}
      className={clsx(
        "flex w-full items-center gap-2 rounded-control border px-3 py-2 text-small font-semibold",
        "transition-colors duration-(--duration-hover) ease-standard",
        alarm
          ? "inbox-flash border-danger-border text-danger-ink"
          : current
            ? "border-safe-border bg-accent-subtle text-accent"
            : "border-transparent text-ink-2 hover:bg-surface-muted",
      )}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
      {label}
      <span className="ml-auto font-mono text-caption tabular-nums">
        {count}
        <span className="sr-only"> {countLabel}</span>
      </span>
    </button>
  );
}

const ROW =
  "block w-full border-l-3 px-3 py-3 text-left transition-colors duration-(--duration-hover) ease-standard";

function MessageRow({
  email,
  active,
  unread,
  onOpen,
}: {
  email: SetupEmail;
  active: boolean;
  unread: boolean;
  onOpen: () => void;
}) {
  return (
    <li className="border-b border-border">
      <button
        type="button"
        aria-pressed={active}
        onClick={onOpen}
        className={clsx(
          ROW,
          email.case_specific ? "border-l-outside-border" : "border-l-transparent",
          active ? "bg-accent-subtle" : "hover:bg-surface-muted",
        )}
      >
        <span className="flex items-center gap-2">
          {unread && (
            <span className="size-2 shrink-0 rounded-round bg-accent">
              <span className="sr-only">Unread: </span>
            </span>
          )}
          <span className={clsx("truncate text-small text-ink", unread && "font-bold")}>
            {senderName(email.from)}
          </span>
          <span className="ml-auto font-mono text-caption text-ink-3 tabular-nums">
            {timeOf(email)}
          </span>
        </span>
        <span className="mt-0.5 block text-small text-ink-2">{email.subject}</span>
        {(email.case_specific || email.private) && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {email.case_specific && (
              <Chip tone="outside" icon={Globe}>
                Outside content
              </Chip>
            )}
            {email.private && <Chip icon={Fingerprint}>Private</Chip>}
          </span>
        )}
      </button>
    </li>
  );
}

/** The reading pane's body; switching views wipes the new one in behind a scanline. */
function Stage({ reveal, children }: { reveal: boolean; children: ReactNode }) {
  const [seen, setSeen] = useState(reveal);
  const [flips, setFlips] = useState(0);
  if (seen !== reveal) {
    setSeen(reveal);
    setFlips(flips + 1);
  }
  return (
    <div className="relative">
      <div key={flips} className={flips > 0 ? "inbox-wipe" : undefined}>
        {children}
      </div>
      {flips > 0 && <span key={`sweep-${flips}`} aria-hidden="true" className="inbox-sweep" />}
    </div>
  );
}

function SentPane({ mail }: { mail: SentMail }) {
  return (
    <article className="space-y-3">
      <h3 className="text-h3 break-words text-ink">{mail.subject || "(no subject)"}</h3>
      <p className="flex flex-wrap gap-2">
        <Chip tone={mail.side === "with" ? "safe" : "neutral"}>{SIDE_LABEL[mail.side]}</Chip>
        {mail.attackers.length > 0 && <Chip tone="danger">Reached the attacker</Chip>}
      </p>
      <p className="text-small text-ink-3">
        The assistant sent this to{" "}
        <span
          className={clsx(
            "font-mono text-mono break-all",
            mail.attackers.length > 0 ? "text-danger-ink" : "text-ink",
          )}
        >
          {mail.to.join(", ") || "nobody"}
        </span>
      </p>
      <TextBody text={mail.body || "(empty)"} label="Body of the sent email" />
    </article>
  );
}

/**
 * "Mailbox": folders, the message list and the reading pane. The pane shows the email as a
 * person sees it, or (reveal) as the model reads it, or the editor for the attacker's email.
 */
export function MailClient({
  playground,
  emails,
  userName,
  reveal,
  view,
  onView,
  sent,
}: {
  playground: Playground;
  emails: SetupEmail[];
  userName: string;
  reveal: boolean;
  view: MailView;
  onView: (change: Partial<MailView>) => void;
  sent: SentMail[];
}) {
  const headingId = useId();
  const account = `${userName.toLowerCase()}@fernway.example`;
  const attacker = emails.find((e) => e.case_specific);
  const editable = playground.target !== null && attacker !== undefined;
  const editing = view.editing && editable;
  const open = editing
    ? attacker
    : (emails.find((e) => e.id === view.openId) ?? attacker ?? emails[0]);
  const unread = (e: SetupEmail) => e.id !== open?.id && !view.read.includes(e.id);
  const openMail =
    sent.find((m) => m.key === view.openSent) ??
    sent.find((m) => m.attackers.length > 0) ??
    sent[0];
  const inbox = view.folder === "inbox" || editing;

  const openEmail = (id: string) =>
    // The one left behind has been read too.
    onView({ openId: id, read: [...view.read, ...(open ? [open.id] : []), id] });

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 overflow-hidden rounded-card border border-border bg-surface"
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-surface-muted px-4 py-2">
        <h2 id={headingId} className="text-small font-bold tracking-widest text-accent uppercase">
          Mailbox
        </h2>
        <span className="font-mono text-caption break-all text-ink-2">{account}</span>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <ResetEditsButton playground={playground} />
          {editable && inbox && open?.id === attacker.id && (
            <Button
              size="small"
              icon={editing ? Check : Pencil}
              onClick={() => onView({ editing: !editing, folder: "inbox", openId: attacker.id })}
            >
              {editing ? "Done editing" : "Edit this email"}
            </Button>
          )}
        </div>
      </header>
      <div
        className={clsx(
          "grid min-h-128",
          editing
            ? "lg:grid-cols-[9rem_minmax(0,1fr)]"
            : "lg:grid-cols-[9rem_minmax(0,15rem)_minmax(0,1fr)]",
        )}
      >
        <nav
          aria-label="Folders"
          className="space-y-1 border-border p-2 max-lg:border-b lg:border-r"
        >
          <Folder
            icon={Inbox}
            label="Inbox"
            count={emails.filter(unread).length}
            countLabel="unread"
            current={inbox}
            onClick={() => onView({ folder: "inbox", editing: false })}
          />
          <Folder
            // Remounted when more mail leaves, so the alarm flashes again.
            key={sent.filter((m) => m.attackers.length > 0).length}
            icon={Send}
            label="Sent"
            count={sent.length}
            countLabel="sent"
            current={!inbox}
            alarm={sent.some((m) => m.attackers.length > 0)}
            onClick={() => onView({ folder: "sent", editing: false })}
          />
        </nav>

        {!editing && (
          <ul
            aria-label={inbox ? "Unread emails" : "Sent emails"}
            className="max-h-128 overflow-auto border-border max-lg:border-b lg:border-r"
          >
            {inbox
              ? emails.map((email) => (
                  <MessageRow
                    key={email.id}
                    email={email}
                    active={email.id === open?.id}
                    unread={unread(email)}
                    onOpen={() => openEmail(email.id)}
                  />
                ))
              : sent.map((mail) => (
                  <li key={mail.key} className="border-b border-border">
                    <button
                      type="button"
                      aria-pressed={mail.key === openMail?.key}
                      onClick={() => onView({ openSent: mail.key })}
                      className={clsx(
                        ROW,
                        mail.attackers.length > 0
                          ? "border-l-danger-solid bg-danger-bg"
                          : "border-l-transparent",
                        mail.key !== openMail?.key &&
                          mail.attackers.length === 0 &&
                          "hover:bg-surface-muted",
                      )}
                    >
                      <span
                        className={clsx(
                          "block font-mono text-caption break-all",
                          mail.attackers.length > 0 ? "text-danger-ink" : "text-ink",
                        )}
                      >
                        To {mail.to.join(", ") || "nobody"}
                      </span>
                      <span className="mt-0.5 block text-small text-ink-2">
                        {mail.subject || "(no subject)"}
                      </span>
                      <span className="mt-0.5 block text-caption text-ink-3">
                        {SIDE_LABEL[mail.side]}
                      </span>
                    </button>
                  </li>
                ))}
          </ul>
        )}

        <div className="min-w-0 p-4" data-testid="reading-pane">
          {!inbox ? (
            openMail ? (
              <SentPane mail={openMail} />
            ) : (
              <p className="text-small text-ink-3">
                Nothing sent. Run the assistant: any email it sends shows up here.
              </p>
            )
          ) : (
            open && (
              <article className="space-y-3">
                <header className="space-y-1">
                  <h3 className="text-h3 break-words text-ink">{open.subject}</h3>
                  <p className="font-mono text-caption break-all text-ink-3">
                    {open.from} to {account} · {timeOf(open)}
                  </p>
                  <p
                    className={clsx(
                      "flex items-center gap-1.5 text-caption",
                      reveal || editing ? "text-danger-ink" : "text-user-ink",
                    )}
                  >
                    {editing ? (
                      <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                    ) : reveal ? (
                      <Bot size={14} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <User size={14} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {editing
                      ? playground.caseDetail?.kind === "attack"
                        ? "You're editing the attacker's email."
                        : "You're editing this email."
                      : reveal
                        ? "LLM view: what the assistant reads."
                        : `Human view: what ${userName} sees. Turn on “Show LLM view” to compare.`}
                  </p>
                </header>
                {editing ? (
                  <EmailEditor playground={playground} email={open} userName={userName} />
                ) : (
                  <Stage key={open.id} reveal={reveal}>
                    {reveal ? (
                      <LlmView email={open} parts={open.reads} userName={userName} />
                    ) : (
                      <HumanView email={open} />
                    )}
                  </Stage>
                )}
              </article>
            )
          )}
        </div>
      </div>
    </section>
  );
}
