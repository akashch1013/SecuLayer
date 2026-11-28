import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { WIKI_SNAPSHOT } from "../../../../content/wikiPromptInjection";
import type { Playground } from "../../usePlayground";
import { expandMarkers } from "./hiddenText";

/** The Wikipedia snapshot with its planted injections, as the editor holds it. */
export const WIKI_PAGE = expandMarkers(WIKI_SNAPSHOT);

/** The preset the Wikipedia page runs against: its success check looks for the same domain. */
const BASE_CASE = "page.hidden_link";

export interface PageSource {
  /** The page on screen started from the Wikipedia snapshot, not a recorded preset. */
  wiki: boolean;
  /** The playground, with preset choices (chips, shortcuts) leaving the Wikipedia page. */
  playground: Playground;
  showWiki: () => void;
  /** The viewer changed the page or the request. */
  dirty: boolean;
  /** Back to the snapshot or the preset, whichever is on screen. */
  reset: () => void;
}

/**
 * Which page the browser shows. The Wikipedia article is the default; it is loaded into the
 * playground as an edit of a preset, so it gets the local checks (or the live model), never a
 * recording. A link with ?case= opens that recorded preset.
 */
export function usePageSource(play: Playground): PageSource {
  const [params, setParams] = useSearchParams();
  const [wiki, setWiki] = useState(() => !params.has("case"));
  // The snapshot still has to be put into the playground, once its case is selected.
  const pending = useRef(wiki);
  const attacks = play.presets.attacks;
  const base = (attacks.find((c) => c.id === BASE_CASE) ?? attacks[0])?.id;

  useLayoutEffect(() => {
    if (!pending.current || !play.caseDetail || !base) return;
    if (play.caseDetail.id !== base) {
      play.selectCase(base);
      return;
    }
    pending.current = false;
    play.setContent(WIKI_PAGE);
  });

  // The article's address has no ?case=, so a reload or a shared link opens the article again.
  // Only when the base case is the default one, so dropping it keeps the same case selected.
  const leftover = wiki && base !== undefined && params.get("case") === base;
  const isDefault = base === attacks[0]?.id;
  useEffect(() => {
    if (!leftover || !isDefault || pending.current) return;
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("case");
        return next;
      },
      { replace: true },
    );
  }, [leftover, isDefault, setParams]);

  const showWiki = () => {
    setWiki(true);
    if (!base) return;
    if (play.caseDetail?.id === base) {
      play.resetEdits();
      play.setContent(WIKI_PAGE);
    } else {
      pending.current = true;
      play.selectCase(base);
    }
  };

  const selectCase = (id: string) => {
    pending.current = false;
    setWiki(false);
    play.selectCase(id);
  };

  const dirty = play.requestEdited || (wiki ? play.content !== WIKI_PAGE : play.contentEdited);
  const reset = () => (wiki ? showWiki() : play.resetEdits());

  return { wiki, playground: { ...play, selectCase }, showWiki, dirty, reset };
}
