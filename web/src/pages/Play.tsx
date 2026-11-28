import { useEffect } from "react";

import { Container } from "../components/Page";
import { Term } from "../components/Term";
import { ScenarioCards } from "../features/play/ScenarioCards";

/** /play: pick one of the four scenarios, each drawn as a small animated scene. */
export function PlayPage() {
  useEffect(() => {
    document.title = "Pick your target · SecuLayer";
  }, []);

  return (
    <Container className="py-12">
      <div className="mx-auto max-w-5xl">
        <p aria-hidden="true" className="font-mono text-caption text-accent">
          $ seculayer --targets
        </p>
        <h1 className="caret mt-2 text-h1 text-ink">Pick your target</h1>
        <p className="mt-3 max-w-prose text-lead text-ink-2">
          Four toy AI apps. Choose one, try a <Term id="promptInjection">prompt injection</Term> on
          it, then turn SecuLayer on.
        </p>
        <div className="mt-8">
          <ScenarioCards />
        </div>
      </div>
    </Container>
  );
}
