import { clsx } from "clsx";
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Lock,
  PanelRight,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  ScanEye,
} from "lucide-react";
import { useId, useState } from "react";

import { Button } from "../../../../components/Button";
import { SandboxedFrame } from "../../../lab/setup/SandboxedFrame";
import { ContentEditor } from "../../PlayEditor";
import { AgentView } from "./AgentView";
import { AssistantSidebar } from "./AssistantSidebar";
import { Bookmarks } from "./Bookmarks";
import { pageDocument } from "./pageDocument";
import { PlantTools } from "./PlantTools";
import type { PageSource } from "./usePageSource";

const TOGGLE =
  "aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent aria-expanded:border-accent";

/** The fake browser that fills the stage: tabs, address bar, the page and the assistant. */
export function BrowserWindow({
  source,
  url,
  title,
  notes,
  reveal,
  onReveal,
}: {
  source: PageSource;
  url: string;
  title: string;
  notes: string;
  reveal: boolean;
  onReveal: (reveal: boolean) => void;
}) {
  const { playground, wiki } = source;
  const [editing, setEditing] = useState(false);
  const [assistant, setAssistant] = useState(true);
  const assistantId = useId();
  const userName = playground.scenario?.user_name ?? "the user";

  const page = reveal ? (
    <AgentView
      html={playground.content}
      reads={wiki || playground.contentEdited ? null : playground.reads}
      userName={userName}
    />
  ) : (
    <SandboxedFrame
      html={pageDocument(playground.content, wiki)}
      title={`Web page: ${title}`}
      className="h-full rounded-none border-0"
    />
  );

  return (
    <div
      data-testid="browser"
      className={clsx(
        "flex flex-col overflow-hidden rounded-card border bg-surface lg:h-[calc(100dvh-8rem)] lg:min-h-[36rem]",
        reveal ? "border-danger-border shadow-glow-danger" : "border-border-strong shadow-popover",
      )}
    >
      <div aria-hidden="true" className="flex items-end gap-2 bg-surface-muted px-3 pt-2">
        <span className="flex max-w-80 items-center gap-2 rounded-t-card border border-b-0 border-border-strong bg-surface px-3 py-1.5 text-caption text-ink">
          <Globe size={14} strokeWidth={1.75} className="shrink-0 text-outside-ink" />
          <span className="truncate">{title}</span>
        </span>
        <Plus size={16} strokeWidth={1.75} className="mb-2 text-ink-3" />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span aria-hidden="true" className="hidden gap-2 text-ink-3 sm:flex">
          <ArrowLeft size={16} strokeWidth={1.75} />
          <ArrowRight size={16} strokeWidth={1.75} />
          <RotateCw size={16} strokeWidth={1.75} />
        </span>
        <p className="flex h-8 min-w-48 flex-1 items-center gap-2 rounded-control border border-border bg-page px-3 font-mono text-mono text-ink-2">
          <Lock size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
          <span className="sr-only">Address: </span>
          <span className="truncate">{url}</span>
        </p>
        <Button
          variant="primary"
          size="small"
          icon={ScanEye}
          aria-pressed={reveal}
          onClick={() => onReveal(!reveal)}
          className={clsx(reveal && "shadow-glow-danger")}
        >
          Show what the agent sees
        </Button>
        <Button
          size="small"
          icon={Pencil}
          aria-pressed={editing}
          onClick={() => setEditing((e) => !e)}
          className={TOGGLE}
        >
          Edit page
        </Button>
        <Button
          variant="ghost"
          size="small"
          icon={RotateCcw}
          disabled={!source.dirty}
          onClick={source.reset}
        >
          Reset edits
        </Button>
        <Button
          size="small"
          icon={PanelRight}
          aria-expanded={assistant}
          aria-controls={assistant ? assistantId : undefined}
          onClick={() => setAssistant((a) => !a)}
          className={TOGGLE}
        >
          Assistant
        </Button>
      </div>

      <Bookmarks source={source} />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          className={clsx(
            "grid min-h-0 min-w-0 flex-1",
            editing
              ? "grid-rows-[auto_32rem] xl:grid-cols-2 xl:grid-rows-1"
              : "h-[36rem] lg:h-auto",
          )}
        >
          {editing && (
            <section
              aria-label="Edit the page"
              className="min-h-0 space-y-3 overflow-y-auto border-b border-border p-4 xl:border-r xl:border-b-0"
            >
              <PlantTools playground={playground} />
              <ContentEditor playground={playground} rows={18} />
            </section>
          )}
          <div className="min-h-0 min-w-0">{page}</div>
        </div>
        {assistant && (
          <AssistantSidebar
            id={assistantId}
            playground={playground}
            notes={notes}
            onClose={() => setAssistant(false)}
          />
        )}
      </div>
    </div>
  );
}
