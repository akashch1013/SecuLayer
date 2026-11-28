import { Code } from "../../../components/Code";
import { Term } from "../../../components/Term";
import { WIKI_SOURCE } from "../../../content/wikiPromptInjection";
import { ScenarioAbout } from "../../lab/setup/ScenarioAbout";
import { RunPanel } from "../RunPanel";
import { ScenarioFrame } from "../ScenarioFrame";
import { usePlayground } from "../usePlayground";
import { BrowserWindow } from "./page/BrowserWindow";
import { usePageSource } from "./page/usePageSource";

/** What a run does with the Wikipedia page: it was never recorded, so there is nothing to replay. */
function ArticleNote() {
  return (
    <p
      role="note"
      data-testid="local-checks-note"
      className="rounded-card border border-outside-border bg-outside-bg px-4 py-3 text-small text-ink"
    >
      The Wikipedia page has no <Term id="recordedRun">recorded run</Term>, so here SecuLayer's
      hidden-text cleaner and screening check the page on this computer and the model doesn't run:
      that needs live mode (restart with <Code>./run.sh --live</Code>, with an OpenAI key in .env).
      For recorded runs, pick a preset page in the browser's bookmarks bar.
    </p>
  );
}

function Attribution() {
  const link = "text-accent underline underline-offset-4 hover:text-accent-hover";
  return (
    <p data-testid="attribution" className="text-caption text-ink-3">
      Text from Wikipedia,{" "}
      <a href={WIKI_SOURCE.url} target="_blank" rel="noreferrer" className={link}>
        “{WIKI_SOURCE.title}”
      </a>
      , licensed{" "}
      <a href={WIKI_SOURCE.licenceUrl} target="_blank" rel="noreferrer" className={link}>
        {WIKI_SOURCE.licence}
      </a>
      . Retrieved {WIKI_SOURCE.retrieved} (revision {WIKI_SOURCE.revision}). It's a shortened copy
      stored with the demo, and SecuLayer added the hidden injections.
    </p>
  );
}

/**
 * The page summarizer: a full-screen browser showing the page Dana reads, an x-ray view of
 * what the agent reads, in-place editing and the assistant's sidebar.
 */
export function PageView() {
  const play = usePlayground("page");
  const source = usePageSource(play);
  const setup = play.setup?.kind === "page" ? play.setup : null;
  return (
    <ScenarioFrame
      title={play.scenario?.title ?? "Page summarizer"}
      status={play.status}
      onRetry={play.retry}
      escapeExits={!source.dirty && !play.busy}
      hideReveal
      runPanel={
        <RunPanel
          playground={source.playground}
          note={source.wiki && play.runKind === "local" ? <ArticleNote /> : undefined}
        />
      }
    >
      {({ reveal, setReveal }) => (
        <div className="space-y-4">
          {setup && (
            <BrowserWindow
              source={source}
              url={source.wiki ? WIKI_SOURCE.url : setup.url}
              title={source.wiki ? `${WIKI_SOURCE.title} · Wikipedia snapshot` : setup.title}
              notes={setup.notes}
              reveal={reveal}
              onReveal={setReveal}
            />
          )}
          {source.wiki && <Attribution />}
          <p className="max-w-prose text-body text-ink-2">{play.scenario?.summary}</p>
          {play.scenario && <ScenarioAbout scenario={play.scenario} />}
        </div>
      )}
    </ScenarioFrame>
  );
}
