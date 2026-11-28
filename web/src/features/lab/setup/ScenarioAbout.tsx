import type { ScenarioDetail } from "../../../api/types";
import { Disclosure } from "../../../components/Disclosure";
import { Term } from "../../../components/Term";
import { TrifectaMarkers } from "../../home/Trifecta";

/** The scenario's kind of injection, its trifecta and "How this app is built". */
export function ScenarioAbout({ scenario }: { scenario: ScenarioDetail }) {
  const direct = scenario.injection.toLowerCase().startsWith("direct");
  return (
    <div className="space-y-3">
      <div>
        <p className="text-small text-ink-3">
          {direct ? (
            <Term id="directInjection">Direct injection</Term>
          ) : (
            <Term id="indirectInjection">Indirect injection</Term>
          )}{" "}
          · the <Term id="lethalTrifecta">lethal trifecta</Term> in this app:
        </p>
        <div className="mt-2">
          <TrifectaMarkers trifecta={scenario.trifecta} />
        </div>
      </div>
      <Disclosure title="How this app is built">
        <div className="max-w-prose space-y-4">
          <ul className="list-disc space-y-1 pl-5 text-body text-ink-2">
            {scenario.how_built.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div>
            <p className="text-small font-semibold text-dev-ink">
              <Term id="developerInstructions">Developer instructions (the system prompt)</Term>
            </p>
            <pre className="mt-2 rounded-control border-l-3 border-dev-ink bg-dev-bg p-4 font-mono text-mono break-words whitespace-pre-wrap text-ink">
              {scenario.developer_instructions}
            </pre>
          </div>
        </div>
      </Disclosure>
    </div>
  );
}
