import { clsx } from "clsx";
import { useId } from "react";

import type { CaseDetail } from "../../api/types";
import type { Playground } from "./usePlayground";

function PresetGroup({
  legend,
  name,
  cases,
  selectedId,
  onSelect,
  tone,
}: {
  legend: string;
  name: string;
  cases: CaseDetail[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  tone: "danger" | "safe";
}) {
  const legendId = useId();
  if (cases.length === 0) return null;
  return (
    <fieldset aria-labelledby={legendId} className="min-w-0">
      <legend id={legendId} className="font-display text-caption text-ink-3 uppercase">
        {legend}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {cases.map((c) => {
          const checked = c.id === selectedId;
          return (
            <label
              key={c.id}
              className={clsx(
                "inline-flex h-9 cursor-pointer items-center rounded-control border px-3 text-small font-semibold",
                "transition-colors duration-(--duration-hover) ease-standard",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                checked
                  ? tone === "danger"
                    ? "border-danger-border bg-danger-bg text-danger-ink"
                    : "border-safe-border bg-safe-bg text-safe-ink"
                  : "border-border-strong bg-surface text-ink-2 hover:border-border-control hover:text-ink",
              )}
            >
              <input
                type="radio"
                name={name}
                value={c.id}
                checked={checked}
                onChange={() => onSelect(c.id)}
                className="sr-only"
              />
              {c.title}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * The preset cases as chips: the attacks, then normal use. One radio group, so arrow keys
 * move between presets; choosing one drops the edits.
 */
export function PresetPicker({
  playground,
  includeNormal = true,
}: {
  playground: Playground;
  includeNormal?: boolean;
}) {
  const name = useId();
  const { attacks, normal } = playground.presets;
  const selectedId = playground.caseDetail?.id;
  return (
    <div className="flex flex-wrap gap-x-8 gap-y-4">
      <PresetGroup
        legend="Preset attacks"
        name={name}
        cases={attacks}
        selectedId={selectedId}
        onSelect={playground.selectCase}
        tone="danger"
      />
      {includeNormal && (
        <PresetGroup
          legend="Normal use"
          name={name}
          cases={normal}
          selectedId={selectedId}
          onSelect={playground.selectCase}
          tone="safe"
        />
      )}
    </div>
  );
}
