import type { ComponentType } from "react";

import type { PlayScenarioId } from "../scenarios";
import { HelpDeskArt } from "./helpdeskArt";
import { InboxArt } from "./inboxArt";
import { PageArt } from "./pageArt";
import { PdfArt } from "./pdfArt";
import { SupportArt } from "./supportArt";
import type { CardArtProps } from "./types";

export type { CardArtProps } from "./types";

/** Each scenario card's art, by scenario id. */
export const CARD_ART: Record<PlayScenarioId, ComponentType<CardArtProps>> = {
  support: SupportArt,
  inbox: InboxArt,
  page: PageArt,
  helpdesk: HelpDeskArt,
  pdf: PdfArt,
};
