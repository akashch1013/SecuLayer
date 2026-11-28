import { useParams } from "react-router";

import { ScenarioFrame } from "../features/play/ScenarioFrame";
import { isPlayScenarioId } from "../features/play/scenarios";
import { SCENES } from "../features/play/scenes";

/** /play/:scenarioId: the scenario's own full-screen view. */
export function ScenarioPage() {
  const { scenarioId } = useParams();
  if (!isPlayScenarioId(scenarioId)) {
    return (
      <ScenarioFrame title="Scenario not found" status="missing">
        {null}
      </ScenarioFrame>
    );
  }
  const View = SCENES[scenarioId];
  return <View key={scenarioId} />;
}
