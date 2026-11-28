import { useState } from "react";

import { ScenarioAbout } from "../../lab/setup/ScenarioAbout";
import { PresetPicker } from "../PresetPicker";
import { RunPanel } from "../RunPanel";
import { ScenarioFrame } from "../ScenarioFrame";
import { usePlayground } from "../usePlayground";
import { AssistantPanel } from "./inbox/AssistantPanel";
import { MailClient, type MailView } from "./inbox/MailClient";
import { sentMail } from "./inbox/mail";
import { ResultToasts } from "./inbox/ResultToasts";
import "./inbox/inbox.css";

const FRESH: MailView = {
  folder: "inbox",
  openId: null,
  openSent: null,
  read: [],
  editing: false,
};

/**
 * The inbox assistant scenario: a mail client you can read as Dana or as the model, an editor
 * for the attacker's email, the assistant's chat input and the two runs.
 */
export function InboxView() {
  const play = usePlayground("inbox");
  const caseId = play.caseDetail?.id ?? null;
  // The mail client's state belongs to one preset: another preset opens a fresh mailbox.
  const [state, setState] = useState({ caseId, view: FRESH });
  if (state.caseId !== caseId) setState({ caseId, view: FRESH });
  const view = state.caseId === caseId ? state.view : FRESH;
  const onView = (change: Partial<MailView>) =>
    setState((s) => ({ ...s, view: { ...s.view, ...change } }));
  const sent = sentMail(play);
  const userName = play.scenario?.user_name ?? "the user";

  return (
    <ScenarioFrame
      title={play.scenario?.title ?? "Inbox assistant"}
      eyebrow="Scenario · inbox assistant"
      summary={play.scenario?.summary}
      status={play.status}
      onRetry={play.retry}
      revealLabel="Show LLM view"
      escapeExits={!play.edited && !play.busy && !view.editing}
      presets={<PresetPicker playground={play} />}
      runPanel={<RunPanel playground={play} />}
    >
      {({ reveal }) => (
        <div className="space-y-8">
          {play.setup?.kind === "inbox" && (
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
              <MailClient
                playground={play}
                emails={play.setup.emails}
                userName={userName}
                reveal={reveal}
                view={view}
                onView={onView}
                sent={sent}
              />
              <AssistantPanel playground={play} />
            </div>
          )}
          {play.scenario && <ScenarioAbout scenario={play.scenario} />}
          <ResultToasts
            playground={play}
            sent={sent}
            userName={userName}
            onOpenSent={(key) => {
              onView({ folder: "sent", openSent: key, editing: false });
              document.querySelector('[data-testid="reading-pane"]')?.scrollIntoView({
                block: "center",
              });
            }}
          />
        </div>
      )}
    </ScenarioFrame>
  );
}
