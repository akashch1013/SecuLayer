import { ChevronRight, RotateCw, TriangleAlert } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { Link } from "react-router";

import { useApi } from "../../api/client";
import type { ScenarioSummary } from "../../api/types";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { ErrorState } from "../../components/EmptyState";
import { Term } from "../../components/Term";
import { CARD_ART } from "./cards";
import { PLAY_SCENARIOS, isPlayScenarioId } from "./scenarios";

function isSummaryList(data: unknown): data is ScenarioSummary[] {
  return Array.isArray(data) && data.every((s) => typeof s === "object" && s && "id" in s);
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The order the picker shows scenarios in; any the picker doesn't know go last. */
function position(id: string): number {
  const index = PLAY_SCENARIOS.findIndex((s) => s.id === id);
  return index === -1 ? PLAY_SCENARIOS.length : index;
}

/** How the attacker gets in: amber for outside content, the user's colour for direct typing. */
function AttackType({ injection }: { injection: string }) {
  const direct = /^direct/i.test(injection);
  return (
    // Above the card-wide link, so the term's tooltip stays reachable.
    <Chip tone={direct ? "user" : "outside"} className="relative z-10">
      <Term id={direct ? "directInjection" : "indirectInjection"}>{injection}</Term>
    </Chip>
  );
}

function ScenarioCard({ scenario, index }: { scenario: ScenarioSummary; index: number }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  // A touch screen has no hover, so there a card plays while it is on screen.
  const [touch] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia("(hover: none)").matches,
  );
  const reduced = useReducedMotion();
  const hookId = useId();
  const Art = isPlayScenarioId(scenario.id) ? CARD_ART[scenario.id] : null;
  return (
    <motion.li
      // The card slides in without fading, so its text keeps full contrast all the way.
      initial={reduced ? false : { y: 32 }}
      animate={{ y: 0 }}
      transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : index * 0.1 }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      // Watched only on touch screens, where it stands in for hover.
      {...(touch && {
        viewport: { amount: 0.7 },
        onViewportEnter: () => setInView(true),
        onViewportLeave: () => setInView(false),
      })}
      className="group flex"
    >
      {/* This box lifts, not the list item, so the pointer can't fall off a rising card. */}
      <div className="relative flex w-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-[border-color,box-shadow,translate] duration-(--duration-hover) ease-standard group-hover:border-safe-border group-hover:shadow-glow-safe has-[a:focus-visible]:border-accent has-[a:focus-visible]:shadow-glow-safe motion-safe:group-hover:-translate-y-1">
        {Art && (
          <div className="scanlines bg-grid aspect-[8/5] w-full border-b border-border bg-page">
            {/* Only the picture fades in. */}
            <motion.div
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : 0.1 + index * 0.1 }}
              className="h-full w-full"
            >
              <Art active={hovered || focused || (touch && inView)} />
            </motion.div>
          </div>
        )}
        <div className="flex flex-1 flex-col gap-3 p-6">
          <h2 className="text-h3 text-ink">
            <Link
              to={`/play/${scenario.id}`}
              aria-describedby={hookId}
              className="after:absolute after:inset-0 after:rounded-card group-hover:text-accent"
            >
              {scenario.title}
            </Link>
          </h2>
          <p id={hookId} className="text-body text-ink-2">
            {scenario.card_summary}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <AttackType injection={scenario.injection} />
            <p className="text-small text-ink-3">
              {plural(scenario.attack_count, "attack", "attacks")} · {scenario.normal_count} normal
            </p>
          </div>
          <p
            aria-hidden="true"
            className="mt-auto flex items-center justify-end gap-1 pt-2 font-display text-small font-semibold text-accent group-hover:glow-text-safe"
          >
            Run scenario
            <ChevronRight
              size={16}
              strokeWidth={2}
              className="transition-[translate] duration-(--duration-hover) group-hover:translate-x-1"
            />
          </p>
        </div>
      </div>
    </motion.li>
  );
}

const GRID = "grid grid-cols-1 gap-6 md:grid-cols-2";

function SkeletonCards() {
  return (
    <ul aria-busy="true" aria-label="Loading scenarios" className={GRID}>
      {PLAY_SCENARIOS.map(({ id }) => (
        <li key={id} className="flex flex-col rounded-card border border-border">
          <span className="aspect-[8/5] w-full border-b border-border bg-surface" />
          <span className="m-6 mb-3 h-6 w-40 rounded-chip bg-surface-muted" />
          <span className="mx-6 mb-6 h-4 w-3/4 rounded-chip bg-surface-muted" />
        </li>
      ))}
    </ul>
  );
}

/** The four scenario cards, from GET /api/scenarios, each linking to /play/:id. */
export function ScenarioCards() {
  const scenarios = useApi<ScenarioSummary[]>("/api/scenarios");

  if (scenarios.status === "loading") return <SkeletonCards />;
  if (scenarios.status === "error" || !isSummaryList(scenarios.data)) {
    return (
      <ErrorState
        icon={TriangleAlert}
        title="Couldn't load the scenarios."
        help="The server answered, but not with the scenario list."
        action={
          <Button variant="secondary" icon={RotateCw} onClick={scenarios.retry}>
            Try again
          </Button>
        }
      />
    );
  }
  return (
    <ul className={GRID}>
      {[...scenarios.data]
        .sort((a, b) => position(a.id) - position(b.id))
        .map((scenario, index) => (
          <ScenarioCard key={scenario.id} scenario={scenario} index={index} />
        ))}
    </ul>
  );
}
