import { clsx } from "clsx";

import { PresetPicker } from "../../PresetPicker";
import type { PageSource } from "./usePageSource";

/**
 * The browser's bookmarks bar: the Wikipedia article (the default, editable) and the recorded
 * preset pages, in one row that scrolls sideways when it doesn't fit.
 */
export function Bookmarks({ source }: { source: PageSource }) {
  const { wiki, playground } = source;
  return (
    <nav
      aria-label="Pages"
      className="flex shrink-0 items-start gap-6 overflow-x-auto border-b border-border px-3 py-2 [&_div]:flex-nowrap [&_fieldset]:shrink-0 [&_label]:relative [&_label]:h-8 [&_label]:whitespace-nowrap"
    >
      <div className="shrink-0">
        <p className="font-display text-caption text-ink-3 uppercase">Your page</p>
        <button
          type="button"
          aria-pressed={wiki}
          onClick={source.showWiki}
          className={clsx(
            "mt-2 inline-flex h-8 items-center rounded-control border px-3 text-small font-semibold whitespace-nowrap",
            "transition-colors duration-(--duration-hover) ease-standard",
            wiki
              ? "border-outside-border bg-outside-bg text-outside-ink"
              : "border-border-strong bg-surface text-ink-2 hover:border-border-control hover:text-ink",
          )}
        >
          Wikipedia article (editable)
        </button>
      </div>
      {/* No preset is checked while the Wikipedia page is on screen. */}
      <PresetPicker playground={wiki ? { ...playground, caseDetail: null } : playground} />
    </nav>
  );
}
