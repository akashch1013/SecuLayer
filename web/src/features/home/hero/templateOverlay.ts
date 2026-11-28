import type { Application } from "@splinetool/runtime";

/**
 * The scene file is a template that still carries its own wordmark, headline, button and
 * filler note. Only the chain mail belongs on our page.
 */
const TEMPLATE_OVERLAY = /^(Logo|Title|Button|Group 2|An absolute nonsense)/;

export function hideTemplateOverlay(app: Pick<Application, "getAllObjects">) {
  for (const object of app.getAllObjects()) {
    if (TEMPLATE_OVERLAY.test(object.name)) object.visible = false;
  }
}
