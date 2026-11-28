import { ChevronRight } from "lucide-react";

import { ButtonLink } from "../../components/Button";
import { SceneBackdrop } from "./hero/SceneBackdrop";
import { TypedLines } from "./hero/TypedLines";
import { HeroResult } from "./HeroResult";

export const HERO_TITLE = "Prompt injection, shown and stopped";

/**
 * The landing hero: a 3D backdrop, the headline, five lines on what the project is, and the
 * one big button into the scenario picker. The pointer passes through the empty space to the
 * scene, which reacts to it.
 */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="scanlines flex min-h-[calc(100dvh-4rem)] flex-col overflow-hidden"
    >
      <SceneBackdrop />
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <p className="font-display text-caption tracking-widest text-accent uppercase">
          SecuLayer · security for agentic AI
        </p>
        <h1
          id="hero-title"
          data-text={HERO_TITLE}
          className="glitch glow-text-safe pointer-events-auto mt-4 max-w-[22ch] font-display text-display text-ink sm:text-hero"
        >
          {HERO_TITLE}
        </h1>
        <div className="mt-6 max-w-prose text-body text-ink-2 sm:text-lead">
          <TypedLines />
        </div>
        <ButtonLink
          to="/play"
          variant="primary"
          trailingIcon={ChevronRight}
          className="pointer-events-auto mt-8 h-16 px-12 font-display text-h3! shadow-glow-safe"
        >
          Hijack an agent
        </ButtonLink>
        <div className="pointer-events-auto">
          <HeroResult />
        </div>
      </div>
    </section>
  );
}
