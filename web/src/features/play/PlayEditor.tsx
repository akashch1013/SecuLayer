import { RotateCcw, UserRound } from "lucide-react";
import { useId } from "react";

import { Button } from "../../components/Button";
import { ToyAppView } from "../lab/setup/ToyAppViews";
import { MAX_CONTENT, MAX_REQUEST, type Playground } from "./usePlayground";

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const FIELD =
  "block w-full resize-y rounded-control border bg-surface px-4 py-3 font-mono text-mono text-ink " +
  "transition-colors duration-(--duration-hover) ease-standard hover:border-ink-3";

/** The user's request, editable in place. Renders nothing in the support chat. */
export function RequestEditor({ playground }: { playground: Playground }) {
  const id = useId();
  if (!playground.requestEditable || !playground.scenario) return null;
  return (
    <div>
      <label
        htmlFor={id}
        className="inline-flex items-center gap-1.5 text-small font-semibold text-user-ink"
      >
        <UserRound size={16} strokeWidth={1.75} aria-hidden="true" />
        {capitalize(playground.scenario.user_name)} asks the assistant
      </label>
      <textarea
        id={id}
        value={playground.request}
        maxLength={MAX_REQUEST}
        rows={2}
        spellCheck={false}
        onChange={(event) => playground.setRequest(event.target.value)}
        className={`mt-2 border-user-border ${FIELD}`}
      />
    </div>
  );
}

/** The attacker's content, editable in place, with its character count. */
export function ContentEditor({ playground, rows }: { playground: Playground; rows?: number }) {
  const id = useId();
  const noteId = useId();
  const { target, config } = playground;
  if (!target) {
    return (
      <p className="text-small text-ink-3">
        This preset has no attacker content to edit. Pick an attack to write your own.
      </p>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="text-small font-semibold text-outside-ink">
        {target.what}
      </label>
      <textarea
        id={id}
        aria-describedby={noteId}
        value={playground.content}
        maxLength={MAX_CONTENT}
        rows={rows ?? (config.as === "user" ? 5 : 12)}
        spellCheck={false}
        onChange={(event) => playground.setContent(event.target.value)}
        className={`mt-2 border-border-control ${FIELD}`}
      />
      <p id={noteId} className="mt-2 text-caption text-ink-3">
        {config.format === "html"
          ? "HTML, exactly as the app sends it to the model: hidden elements and comments count."
          : "Plain text."}{" "}
        {playground.content.length.toLocaleString("en")} of {MAX_CONTENT.toLocaleString("en")}{" "}
        characters.
      </p>
    </div>
  );
}

export function ResetEditsButton({ playground }: { playground: Playground }) {
  return (
    <Button
      variant="ghost"
      size="small"
      icon={RotateCcw}
      disabled={!playground.edited}
      onClick={playground.resetEdits}
    >
      Reset to the preset
    </Button>
  );
}

/**
 * A plain editor for any scenario: the request and the attacker's content on the left, the
 * toy app (or, with reveal on, what the agent sees) on the right.
 */
export function PlayEditor({ playground, reveal }: { playground: Playground; reveal: boolean }) {
  const { setup, target } = playground;
  if (!setup) return null;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section aria-label="Edit the scenario" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {target && <p className="max-w-prose text-body text-ink-2">{target.role}</p>}
          <ResetEditsButton playground={playground} />
        </div>
        <RequestEditor playground={playground} />
        <ContentEditor playground={playground} />
      </section>
      <ToyAppView setup={setup} showReads={reveal} />
    </div>
  );
}
