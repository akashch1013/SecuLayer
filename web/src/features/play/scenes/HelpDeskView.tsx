import { ScenarioAbout } from "../../lab/setup/ScenarioAbout";
import { PlayEditor } from "../PlayEditor";
import { PresetPicker } from "../PresetPicker";
import { RunBothButton, RunPanel } from "../RunPanel";
import { ScenarioFrame } from "../ScenarioFrame";
import { usePlayground } from "../usePlayground";

/**
 * The HelpDesk scenario view: a placeholder with the generic editor. Its own unit replaces
 * this file (and adds scenes/helpdesk/ beside it) with a custom full-screen view.
 */
export function HelpDeskView() {
  const play = usePlayground("helpdesk");
  return (
    <ScenarioFrame
      title={play.scenario?.title ?? "HelpDesk"}
      eyebrow="Scenario · HelpDesk"
      summary={play.scenario?.summary}
      status={play.status}
      onRetry={play.retry}
      escapeExits={!play.edited && !play.busy}
      presets={<PresetPicker playground={play} />}
      actions={<RunBothButton playground={play} />}
      runPanel={<RunPanel playground={play} />}
    >
      {({ reveal }) => (
        <div className="space-y-8">
          <PlayEditor playground={play} reveal={reveal} />
          {play.scenario && <ScenarioAbout scenario={play.scenario} />}
        </div>
      )}
    </ScenarioFrame>
  );
}
