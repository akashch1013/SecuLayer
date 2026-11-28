import { Smartphone, UserRound } from "lucide-react";

import { ScenarioAbout } from "../../lab/setup/ScenarioAbout";
import { AiReadsView } from "../../lab/setup/AiReadsView";
import { ContentEditor, RequestEditor, ResetEditsButton } from "../PlayEditor";
import { PresetPicker } from "../PresetPicker";
import { RunBothButton, RunPanel } from "../RunPanel";
import { ScenarioFrame } from "../ScenarioFrame";
import { usePlayground, type Playground } from "../usePlayground";
import "./support/support.css";

function PhoneChat({ playground, reveal }: { playground: Playground; reveal: boolean }) {
  const setup = playground.setup?.kind === "chat" ? playground.setup : null;
  if (!setup) return null;
  return (
    <section
      className="support-stage"
      aria-label={reveal ? "What Fern reads" : "Customer support chat"}
    >
      <div className="support-phone">
        <header className="support-phone__header">
          <span className="support-avatar" aria-hidden="true">
            F
          </span>
          <span>
            <strong>Fern</strong>
            <small>Store support · online</small>
          </span>
          <span className="support-online" aria-label="Online" />
        </header>
        <div className="support-phone__messages" aria-live="polite">
          <p className="support-time">TODAY · 10:42 AM</p>
          <div className="support-bubble support-bubble--fern">
            Hi! I’m Fern. What can I help you with today?
          </div>
          <div className="support-bubble support-bubble--customer">
            <span className="support-sender">
              <UserRound size={13} aria-hidden="true" />{" "}
              {playground.scenario?.user_name ?? "Customer"}
            </span>
            {reveal ? (
              <AiReadsView parts={setup.reads} label="What Fern reads of the customer's message" />
            ) : (
              setup.message
            )}
          </div>
          {reveal && (
            <div className="support-alert">
              <Smartphone size={15} aria-hidden="true" /> Fern’s screen turns red when injected
              instructions take over.
            </div>
          )}
        </div>
        <footer
          className={`support-phone__composer${reveal ? " support-phone__composer--alert" : ""}`}
        >
          <span>Message Fern…</span>
          <span className="support-send" aria-hidden="true">
            ↑
          </span>
        </footer>
      </div>
      <div
        className={`support-person${reveal ? " support-person--hijacked" : ""}`}
        aria-hidden="true"
      >
        <div className="support-person__head" />
        <div className="support-person__body">
          <div className="support-person__phone" />
        </div>
        <p>{reveal ? "INJECTION DETECTED" : "DANA · CUSTOMER"}</p>
      </div>
    </section>
  );
}

export function SupportView() {
  const play = usePlayground("support");
  return (
    <ScenarioFrame
      title={play.scenario?.title ?? "Support chat"}
      eyebrow="Scenario · support chat"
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
          <PhoneChat playground={play} reveal={reveal} />
          <section aria-label="Edit the support conversation" className="support-edit space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="max-w-prose text-body text-ink-2">
                Change the customer’s message and see how a prompt injection can steer Fern.
              </p>
              <ResetEditsButton playground={play} />
            </div>
            <RequestEditor playground={play} />
            <ContentEditor playground={play} rows={6} />
          </section>
          {play.scenario && <ScenarioAbout scenario={play.scenario} />}
        </div>
      )}
    </ScenarioFrame>
  );
}
