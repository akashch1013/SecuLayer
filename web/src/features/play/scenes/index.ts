import type { ComponentType } from "react";

import { isPlayScenarioId, type PlayScenarioId } from "../scenarios";
import { HelpDeskView } from "./HelpDeskView";
import { InboxView } from "./InboxView";
import { PageView } from "./PageView";
import { PdfView } from "./PdfView";
import { SupportView } from "./SupportView";

/** Each scenario's full-screen view, by scenario id (/play/:scenarioId). */
export const SCENES: Record<PlayScenarioId, ComponentType> = {
  support: SupportView,
  inbox: InboxView,
  page: PageView,
  helpdesk: HelpDeskView,
  pdf: PdfView,
};

/** The view for a scenario id, or null when there's no such scenario. */
export function sceneFor(id: string | undefined): ComponentType | null {
  return isPlayScenarioId(id) ? SCENES[id] : null;
}
