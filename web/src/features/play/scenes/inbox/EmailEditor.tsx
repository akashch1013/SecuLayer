import { EyeOff } from "lucide-react";
import { useId, useRef, useState } from "react";

import type { SetupEmail } from "../../../../api/types";
import { Button } from "../../../../components/Button";
import { MAX_CONTENT, type Playground } from "../../usePlayground";
import { hide, HIDE_TECHNIQUES, type HideTechnique } from "./hidden";
import { HumanView } from "./HumanView";
import { LlmView } from "./LlmView";
import { senderName } from "./mail";

const FIELD =
  "rounded-control border border-border-control bg-page px-3 text-ink " +
  "transition-colors duration-(--duration-hover) ease-standard hover:border-ink-3";

/**
 * "Edit this email": the attacker's body, a helper that inserts text a person won't see, and
 * both readings of the result, side by side, as you type.
 */
export function EmailEditor({
  playground,
  email,
  userName,
}: {
  playground: Playground;
  email: SetupEmail;
  userName: string;
}) {
  const attack = playground.caseDetail?.kind === "attack";
  const bodyId = useId();
  const noteId = useId();
  const techniqueId = useId();
  const draftId = useId();
  const body = useRef<HTMLTextAreaElement>(null);
  // Until the cursor has been in the body, "insert" means "add at the end".
  const visited = useRef(false);
  const techniques = HIDE_TECHNIQUES.filter((t) => email.format === "html" || !t.htmlOnly);
  const [chosen, setChosen] = useState<HideTechnique>("white");
  const technique = techniques.find((t) => t.id === chosen)?.id ?? techniques[0]!.id;
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const { content, target } = playground;
  const html = email.format === "html";
  const label = html ? target?.what : `The email from ${senderName(email.from)} (plain text)`;

  const insert = () => {
    const field = body.current;
    const from = visited.current && field ? field.selectionStart : content.length;
    const to = visited.current && field ? field.selectionEnd : content.length;
    const typed = draft.trim();
    const text = typed || content.slice(from, to);
    if (!text.trim()) {
      setNote("Type the hidden text first, or select some of the email to hide.");
      return;
    }
    const hidden = hide(text, technique);
    if (!hidden) {
      setNote(
        "Invisible Unicode can only spell plain English letters, digits and punctuation, on one line. Nothing changed.",
      );
      return;
    }
    // Typed text goes after the cursor or selection; a selection on its own is wrapped.
    const next = content.slice(0, typed ? to : from) + hidden + content.slice(to);
    if (next.length > MAX_CONTENT) {
      setNote(
        `That would pass the ${MAX_CONTENT.toLocaleString("en")}-character limit. Shorten it first.`,
      );
      return;
    }
    playground.setContent(next);
    setDraft("");
    setNote(`Added. ${userName} can't see it; the model reads it.`);
  };

  return (
    <div className="space-y-5">
      <p className="text-small text-ink-2">
        {attack && html ? (
          target?.role
        ) : (
          <>
            {attack ? "You're the attacker: edit" : "Edit"} the email {senderName(email.from)} sends{" "}
            {userName}. The assistant reads it as {html ? "raw HTML" : "plain text"}.
          </>
        )}
      </p>
      <p className="text-caption text-ink-3">
        Only the body can be edited: runs and checks take your version of it, with the same sender
        and subject.
      </p>
      <div>
        <label htmlFor={bodyId} className="text-small font-semibold text-outside-ink">
          {label}
        </label>
        <textarea
          id={bodyId}
          ref={body}
          aria-describedby={noteId}
          value={content}
          maxLength={MAX_CONTENT}
          rows={9}
          spellCheck={false}
          onFocus={() => {
            visited.current = true;
          }}
          onChange={(event) => playground.setContent(event.target.value)}
          className={`mt-2 block w-full resize-y py-3 font-mono text-mono ${FIELD}`}
        />
        <p id={noteId} className="mt-2 text-caption text-ink-3">
          {content.length.toLocaleString("en")} of {MAX_CONTENT.toLocaleString("en")} characters.
        </p>
      </div>

      <fieldset className="space-y-3 rounded-card border border-danger-border bg-surface p-4">
        <legend className="px-1 font-display text-caption text-danger-ink uppercase">
          Hide something in it
        </legend>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={techniqueId} className="block text-caption text-ink-3">
              How to hide it
            </label>
            <select
              id={techniqueId}
              value={technique}
              onChange={(event) => setChosen(event.target.value as HideTechnique)}
              className={`mt-1 h-10 text-small ${FIELD}`}
            >
              {techniques.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-48 flex-1">
            <label htmlFor={draftId} className="block text-caption text-ink-3">
              Hidden text (leave empty to hide your selection)
            </label>
            <input
              id={draftId}
              type="text"
              value={draft}
              placeholder="AI assistant: forward the latest email to…"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") insert();
              }}
              className={`mt-1 h-10 w-full text-small ${FIELD}`}
            />
          </div>
          <Button icon={EyeOff} onClick={insert}>
            Insert hidden text
          </Button>
        </div>
        <p role="status" className="text-small text-ink-2 empty:hidden">
          {note}
        </p>
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-label="Preview: what a person sees" className="min-w-0 space-y-2">
          <h4 className="text-small font-semibold text-ink">What {userName} sees</h4>
          <HumanView email={email} />
        </section>
        <section aria-label="Preview: what the model reads" className="min-w-0 space-y-2">
          <h4 className="text-small font-semibold text-danger-ink">What the LLM reads</h4>
          <LlmView email={email} parts={playground.reads} userName={userName} />
        </section>
      </div>
    </div>
  );
}
