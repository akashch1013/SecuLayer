import { LoaderCircle, RotateCw, SearchX, TriangleAlert, X } from "lucide-react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router";

import { Button, ButtonLink } from "../../components/Button";
import { EmptyState, ErrorState } from "../../components/EmptyState";
import { Switch } from "../../components/Switch";
import { isTyping } from "../lab/PresenterShortcuts";

export interface ScenarioFrameContext {
  /** "Show what the agent sees" is on. */
  reveal: boolean;
  setReveal: (reveal: boolean) => void;
}

const FrameContext = createContext<ScenarioFrameContext | null>(null);

/** The frame's reveal state, for anything rendered inside a ScenarioFrame. */
export function useScenarioFrame(): ScenarioFrameContext {
  const value = use(FrameContext);
  if (value === null) throw new Error("useScenarioFrame must be used inside ScenarioFrame");
  return value;
}

export type ScenarioFrameStatus = "loading" | "ready" | "missing" | "error";

export interface ScenarioFrameProps {
  /** The scenario's name: the page's only h1, and the document title. */
  title: string;
  /** A short label above the title, such as "Scenario 2 of 4". */
  eyebrow?: ReactNode;
  /** One or two sentences under the title. */
  summary?: ReactNode;
  /** The preset attacks (chips or similar), under the title. */
  presets?: ReactNode;
  /** Extra controls on the right of the header, such as "Run both". */
  actions?: ReactNode;
  /** Controlled reveal state; leave both out to let the frame keep it. */
  reveal?: boolean;
  onRevealChange?: (reveal: boolean) => void;
  defaultReveal?: boolean;
  /** The reveal switch's label. */
  revealLabel?: string;
  /** Hide the reveal switch (the view brings its own). */
  hideReveal?: boolean;
  /**
   * Escape leaves the scenario (default true). Pass false while leaving would lose work, such
   * as unsaved edits or a run in progress; the Exit button still works.
   */
  escapeExits?: boolean;
  /** Loading, not found and error states replace the stage and run panel. */
  status?: ScenarioFrameStatus;
  onRetry?: () => void;
  /** The main stage: a node, or a function of the reveal state. */
  children: ReactNode | ((frame: ScenarioFrameContext) => ReactNode);
  /** The run results, under the stage. */
  runPanel?: ReactNode;
}

/** Where "Exit scenario" goes. */
export const EXIT_TO = "/play";

/** True when Escape belongs to something else: a field, a dialog, a menu, a popover or a tooltip. */
function escapeIsTaken(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || isTyping(event.target)) return true;
  return (
    document.querySelector(
      '[role="dialog"], [role="alertdialog"], [role="menu"], [role="tooltip"]',
    ) !== null
  );
}

/**
 * The full-screen layout of one scenario: a fixed "Exit scenario" button (Escape does the
 * same), the title area with the presets, the "Show what the agent sees" switch, the main
 * stage and the run panel. It renders no site top bar or footer.
 */
export function ScenarioFrame({
  title,
  eyebrow,
  summary,
  presets,
  actions,
  reveal: controlledReveal,
  onRevealChange,
  defaultReveal = false,
  revealLabel = "Show what the agent sees",
  hideReveal = false,
  escapeExits = true,
  status = "ready",
  onRetry,
  children,
  runPanel,
}: ScenarioFrameProps) {
  const navigate = useNavigate();
  const [ownReveal, setOwnReveal] = useState(defaultReveal);
  const reveal = controlledReveal ?? ownReveal;
  const setReveal = useCallback(
    (next: boolean) => {
      if (controlledReveal === undefined) setOwnReveal(next);
      onRevealChange?.(next);
    },
    [controlledReveal, onRevealChange],
  );
  const frame = useMemo(() => ({ reveal, setReveal }), [reveal, setReveal]);

  useEffect(() => {
    document.title = `${title} · SecuLayer`;
  }, [title]);

  useEffect(() => {
    if (!escapeExits) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || escapeIsTaken(event)) return;
      event.preventDefault();
      void navigate(EXIT_TO);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, escapeExits]);

  return (
    <FrameContext value={frame}>
      <div className="bg-grid relative min-h-dvh">
        <ButtonLink
          to={EXIT_TO}
          variant="secondary"
          size="small"
          icon={X}
          className="fixed top-3 right-3 z-40 bg-page shadow-popover"
          aria-keyshortcuts="Escape"
        >
          Exit scenario
        </ButtonLink>
        <div className="mx-auto w-full max-w-content px-6 pt-6 pb-16 xl:px-8">
          <header className="space-y-4 pr-40">
            {eyebrow && (
              <p className="font-display text-caption tracking-widest text-accent uppercase">
                {eyebrow}
              </p>
            )}
            <h1 className="text-h1 text-ink">{title}</h1>
            {summary && <div className="max-w-prose text-body text-ink-2">{summary}</div>}
          </header>
          {status === "ready" ? (
            <>
              {(presets || actions || !hideReveal) && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-y border-border py-4">
                  <div className="min-w-0 flex-1">{presets}</div>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    {!hideReveal && (
                      <Switch label={revealLabel} checked={reveal} onCheckedChange={setReveal} />
                    )}
                    {actions}
                  </div>
                </div>
              )}
              <div className="mt-8">
                {typeof children === "function" ? children(frame) : children}
              </div>
              {runPanel && <div className="mt-12">{runPanel}</div>}
            </>
          ) : (
            <div className="mt-8">
              <FrameStatus status={status} onRetry={onRetry} />
            </div>
          )}
        </div>
      </div>
    </FrameContext>
  );
}

function FrameStatus({
  status,
  onRetry,
}: {
  status: Exclude<ScenarioFrameStatus, "ready">;
  onRetry: (() => void) | undefined;
}) {
  if (status === "loading") {
    return (
      <p className="flex items-center gap-2 text-body text-ink-3" aria-live="polite">
        <LoaderCircle
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
        Loading the scenario…
      </p>
    );
  }
  if (status === "missing") {
    return (
      <EmptyState
        icon={SearchX}
        title="There's no scenario with that name."
        help="Pick one of the four toy apps instead."
        action={
          <ButtonLink to={EXIT_TO} variant="secondary">
            Pick a scenario
          </ButtonLink>
        }
      />
    );
  }
  return (
    <ErrorState
      icon={TriangleAlert}
      title="Couldn't load this scenario."
      help="The server answered, but not with the scenario's data."
      action={
        onRetry && (
          <Button variant="secondary" icon={RotateCw} onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}
