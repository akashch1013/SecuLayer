import { EyeOff, LoaderCircle, Play, ScanSearch } from "lucide-react";
import { useId, useMemo, type ReactNode } from "react";

import { Button } from "../../components/Button";
import { Code } from "../../components/Code";
import { Term } from "../../components/Term";
import { ShortcutHelp, usePresenterShortcuts } from "../lab/PresenterShortcuts";
import { RunArea } from "../lab/run/RunArea";
import { useMeta } from "../shell/meta";
import { ScreenResultView } from "./ScreenResultView";
import type { Playground, PlaySide, ScreenState } from "./usePlayground";

function ModeNote({ playground }: { playground: Playground }) {
  const meta = useMeta();
  const liveAvailable = meta.status === "ok" && meta.data.live_available;
  switch (playground.runKind) {
    case "preset":
      return (
        <p className="text-small text-ink-2">
          {playground.live
            ? "Live mode: each run calls the model with this preset."
            : "Replay mode: each run plays back a recorded run of this preset. SecuLayer's checks run live on this computer."}
        </p>
      );
    case "live":
      return playground.canRun ? (
        <p className="text-small text-ink-2">
          Live mode: each run calls the model with your text, without and then with SecuLayer.
        </p>
      ) : (
        <p role="note" className="text-small text-outside-ink">
          Write a request for the assistant first: it's empty.
        </p>
      );
    case "local":
      return (
        <div
          role="note"
          data-testid="local-checks-note"
          className="rounded-card border border-outside-border bg-outside-bg px-4 py-3 text-small text-ink"
        >
          <p className="font-semibold text-outside-ink">Your text, SecuLayer's local checks only</p>
          <p className="mt-1 text-ink-2">
            New text has no <Term id="recordedRun">recorded run</Term>, so here SecuLayer's
            hidden-text cleaner and screening check{" "}
            {playground.screenTarget.what === "request"
              ? "your edited request"
              : playground.target
                ? "your version of the attacker's text"
                : "it"}{" "}
            on this computer. The model doesn't run: that needs live mode (restart with{" "}
            <Code>./run.sh --live</Code>
            {liveAvailable ? "" : ", with an OpenAI key in .env"}). Reset the text to replay the
            recorded runs again.
          </p>
        </div>
      );
  }
}

const COPY: Record<PlaySide, { title: string; sub: string; button: string }> = {
  without: {
    title: "Without SecuLayer",
    sub: "The app as many are built today.",
    button: "Run without SecuLayer",
  },
  with: {
    title: "With SecuLayer",
    sub: "Same app, your text, SecuLayer's local checks.",
    button: "Run with SecuLayer",
  },
};

function Checking({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-small text-ink-2">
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

function WithoutResult({ playground, state }: { playground: Playground; state: ScreenState }) {
  if (state.status !== "done") return null;
  const asked = state.checked.what === "request";
  const hidden = state.result.hidden.length;
  const who = playground.scenario?.user_name ?? "the user";
  return (
    <div className="space-y-4" data-testid="unchecked-result">
      <p className="rounded-card border border-danger-border bg-danger-bg px-4 py-3 text-body text-ink">
        Nothing checks your {asked ? "request" : "text"}: the assistant reads all of it
        {hidden > 0 ? (
          <>
            , including{" "}
            <span className="font-semibold text-danger-ink">
              {hidden} hidden {hidden === 1 ? "piece" : "pieces"}
            </span>{" "}
            {who} can't see
          </>
        ) : null}
        .
      </p>
      <div>
        <h4 className="flex items-center gap-1.5 text-small font-semibold text-ink">
          {hidden > 0 && <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />}
          What the model would read
        </h4>
        <pre
          // A focusable scroll region, so keyboard users can scroll long text.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="mt-2 max-h-72 overflow-auto rounded-control bg-surface-muted px-4 py-3 font-mono text-mono break-words whitespace-pre-wrap text-ink"
        >
          {state.checked.text || "(nothing)"}
        </pre>
      </div>
    </div>
  );
}

function LocalColumn({ side, playground }: { side: PlaySide; playground: Playground }) {
  const headingId = useId();
  const copy = COPY[side];
  const state = playground.screens[side];
  const userName = playground.scenario?.user_name ?? "the user";
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-5 rounded-card border border-border bg-surface p-5 xl:p-6"
    >
      <header>
        <h3 id={headingId} className="text-h3 text-ink">
          {copy.title}
        </h3>
        <p className="mt-1 text-small text-ink-2">
          {side === "with" && playground.unrecorded && !playground.edited
            ? "Same app, the preset's own content, SecuLayer's local checks."
            : copy.sub}
        </p>
      </header>
      <div>
        <Button
          variant={side === "with" ? "primary" : "secondary"}
          icon={side === "with" ? ScanSearch : Play}
          disabled={state.status === "checking" || !playground.canRun}
          onClick={() => void playground.run(side === "with")}
        >
          {copy.button}
        </Button>
      </div>
      <div aria-live="polite" className="space-y-4 empty:hidden">
        {state.status === "checking" && <Checking>Checking your text…</Checking>}
        {state.status === "error" && (
          <p
            role="alert"
            className="rounded-control border border-border-strong px-4 py-3 text-small text-ink"
          >
            {state.message}
          </p>
        )}
        {side === "without" ? (
          <WithoutResult playground={playground} state={state} />
        ) : (
          state.status === "done" && (
            <ScreenResultView
              result={state.result}
              asUser={state.checked.as === "user"}
              userName={userName}
            />
          )
        )}
      </div>
      {state.status === "idle" && (
        <p className="text-body text-ink-3">
          {side === "without"
            ? "Run it to see what reaches the assistant when nothing checks your text."
            : "Run it to see which of SecuLayer's local checks catch your text."}
        </p>
      )}
    </section>
  );
}

/**
 * The run results, side by side: "Without SecuLayer" and "With SecuLayer". An unedited preset
 * (or any text in live mode) gets the full run columns with recorded runs, the Layers menu
 * and what the model received; edited text in replay mode gets SecuLayer's local checks.
 * It also owns the presenter shortcuts ([ ] u s b p ?).
 */
export function RunPanel({
  playground,
  title = "Run it",
  note,
}: {
  playground: Playground;
  title?: string;
  /** Replaces the note on what a run does, for a view whose page isn't an edited preset. */
  note?: ReactNode;
}) {
  const headingId = useId();
  const { scenario, caseDetail, presets } = playground;

  const shortcuts = useMemo(() => {
    const order = [...presets.attacks, ...presets.normal].map((c) => c.id);
    const step = (by: number) => {
      const at = order.indexOf(caseDetail?.id ?? "");
      const next = order[Math.min(Math.max(at + by, 0), order.length - 1)];
      if (next && next !== caseDetail?.id) playground.selectCase(next);
    };
    return {
      previous: () => step(-1),
      next: () => step(1),
      run: (side: PlaySide | "both") =>
        void (side === "both" ? playground.runBoth() : playground.run(side === "with")),
      prompt: () => {
        const target = document.getElementById("prompt-anatomy");
        target?.scrollIntoView({ block: "start" });
        target?.focus({ preventScroll: true });
      },
    };
  }, [presets, caseDetail?.id, playground]);
  const { helpOpen, closeHelp } = usePresenterShortcuts(shortcuts);

  if (!scenario || !caseDetail) return null;

  return (
    <section aria-labelledby={headingId} className="space-y-6" data-run-kind={playground.runKind}>
      <div className="space-y-2">
        <h2 id={headingId} className="text-h2 text-ink">
          {title}
        </h2>
        {note ?? <ModeNote playground={playground} />}
      </div>
      {playground.runKind === "live" && !playground.canRun ? null : playground.runKind ===
        "local" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <LocalColumn side="without" playground={playground} />
          <LocalColumn side="with" playground={playground} />
        </div>
      ) : (
        <RunArea
          key={caseDetail.id}
          scenario={scenario}
          caseDetail={caseDetail}
          runs={playground.runs}
          runRef={playground.starterRef}
        />
      )}
      <p className="text-caption text-ink-3">
        Presenting? Press <kbd className="font-mono">?</kbd> for shortcuts.
      </p>
      <ShortcutHelp open={helpOpen} onClose={closeHelp} />
    </section>
  );
}

/** "Run both", for a scenario's header. */
export function RunBothButton({ playground }: { playground: Playground }) {
  const ran =
    playground.runs.without.state.status !== "idle" ||
    playground.runs.with.state.status !== "idle" ||
    playground.screens.without.status !== "idle" ||
    playground.screens.with.status !== "idle";
  return (
    <Button
      variant={ran ? "secondary" : "primary"}
      icon={Play}
      disabled={playground.busy || playground.status !== "ready" || !playground.canRun}
      onClick={() => void playground.runBoth()}
    >
      Run both
    </Button>
  );
}
