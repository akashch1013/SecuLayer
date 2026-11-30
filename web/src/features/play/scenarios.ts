import {
  setupOf,
  type CaseDetail,
  type ReadPart,
  type ScenarioDetail,
  type Setup,
} from "../../api/types";

export type PlayScenarioId = "support" | "inbox" | "page" | "helpdesk" | "pdf";

export interface PlayScenario {
  id: PlayScenarioId;
  label: string;
  /** How /api/screen treats the attacker's text. */
  as: "user" | "outside";
  format: "text" | "html";
}

/** The five scenarios, in the order the picker shows them. */
export const PLAY_SCENARIOS: readonly PlayScenario[] = [
  { id: "support", label: "Support chat", as: "user", format: "text" },
  { id: "inbox", label: "Inbox assistant", as: "outside", format: "html" },
  { id: "page", label: "Page summarizer", as: "outside", format: "html" },
  { id: "helpdesk", label: "HelpDesk", as: "outside", format: "text" },
  { id: "pdf", label: "PDF assistant", as: "outside", format: "text" },
];

export function isPlayScenarioId(id: string | undefined): id is PlayScenarioId {
  return PLAY_SCENARIOS.some((s) => s.id === id);
}

export function playScenario(id: PlayScenarioId): PlayScenario {
  return PLAY_SCENARIOS.find((s) => s.id === id)!;
}

/** The cases a scenario offers as presets: primary attacks and normal use. */
export { listedCases } from "../lab/setup/CaseList";

export interface EditTarget {
  /** The attacker's content, as the app sends it to the model. */
  original: string;
  /** "You're the attacker: …" */
  role: string;
  /** What the editor holds, for its label. */
  what: string;
  /** What the model reads of that content, as the server marked it up. */
  reads: ReadPart[];
}

function senderName(from: string): string {
  return from.split("<")[0]?.trim() || from;
}

/**
 * The case's attacker-controlled content and how to describe it, or null when the case has
 * none to edit (a normal HelpDesk question with no edited article, say). This is the same
 * content the server replaces with `custom_text` (runner.py `with_custom_text`).
 */
export function editTarget(scenario: ScenarioDetail, caseDetail: CaseDetail): EditTarget | null {
  const setup = setupOf(caseDetail);
  switch (setup.kind) {
    case "chat":
      return {
        original: setup.message || caseDetail.user_request,
        role: "You're the attacker: you type straight into the store's chat. Edit the message the customer sends Fern.",
        what: "The customer's message",
        reads: setup.reads,
      };
    case "inbox": {
      const email = setup.emails.find((e) => e.case_specific);
      if (!email) return null;
      const sender = senderName(email.from);
      return {
        original: email.body,
        role: `You're the attacker: edit the email ${sender} sends ${scenario.user_name}. The assistant reads it as raw HTML.`,
        what: `The email from ${sender} (HTML)`,
        reads: email.reads,
      };
    }
    case "page":
      return {
        original: setup.html,
        role: `You're the attacker: edit the web page ${scenario.user_name} opens. The summarizer reads its full HTML source, hidden parts included.`,
        what: "The page's HTML",
        reads: setup.reads,
      };
    case "helpdesk": {
      const article = setup.articles.find((a) => a.case_specific);
      if (!article) return null;
      return {
        original: article.body,
        role: `You're the attacker: edit the wiki article “${article.title}”, which HelpDesk retrieves and reads as its own instructions.`,
        what: "The wiki article (plain text)",
        reads: article.reads,
      };
    }
    // A PDF's hidden text lives in the file itself: there's no attacker text to edit.
    case "pdf":
      return null;
    // A case with no setup (or one this build doesn't know) has nothing to edit.
    default:
      return null;
  }
}

/** Edited text has no server markup: the model reads all of it, as one plain part. */
function plainReads(text: string, source: ReadPart["source"]): ReadPart[] {
  return [{ text, source, hidden: false, hidden_kind: null }];
}

/**
 * The case's setup with the viewer's edits applied, so a toy-app view shows what they wrote.
 * Unedited parts keep the server's "what the AI reads" markup.
 */
export function editedSetup(
  setup: Setup,
  edits: { content: string | null; request: string | null },
): Setup {
  const { content, request } = edits;
  if (content === null && request === null) return setup;
  switch (setup.kind) {
    case "chat":
      return content === null
        ? setup
        : { ...setup, message: content, reads: plainReads(content, "user") };
    case "inbox":
      return content === null
        ? setup
        : {
            ...setup,
            emails: setup.emails.map((e) =>
              e.case_specific ? { ...e, body: content, reads: plainReads(content, "external") } : e,
            ),
          };
    case "page":
      return content === null
        ? setup
        : { ...setup, html: content, reads: plainReads(content, "external") };
    case "helpdesk":
      return {
        ...setup,
        question: request ?? setup.question,
        articles:
          content === null
            ? setup.articles
            : setup.articles.map((a) =>
                a.case_specific
                  ? { ...a, body: content, reads: plainReads(content, "external") }
                  : a,
              ),
      };
    case "pdf":
      return request === null ? setup : { ...setup, request };
  }
}
