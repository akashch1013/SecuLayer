import type { ReadPart, SetupDocument } from "../../../../api/types";
import type { PdfTextItem } from "./pdfjs";

/** A short tag for why a viewer doesn't show a piece of text, from the server's reason. */
export function shortReason(reason: string): string {
  if (/same colou?r/i.test(reason)) return "White on white";
  if (/render mode/i.test(reason)) return "Invisible render mode";
  const tiny = /too small[^(]*\(([^)]+)\)/i.exec(reason);
  if (tiny) return `${tiny[1]} text`;
  if (/too small/i.test(reason)) return "Tiny text";
  if (/outside the page|off the page/i.test(reason)) return "Off the page";
  if (/document property|metadata/i.test(reason)) return "Document property";
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

const norm = (text: string) => text.replace(/\s+/g, " ").trim();

/** The server's reason for one hidden part of what the model reads, if it gave one. */
export function reasonFor(part: ReadPart, document: SetupDocument): string | null {
  const text = norm(part.text);
  if (!text) return null;
  const found =
    document.hidden.find((h) => norm(h.text) === text) ??
    document.hidden.find((h) => norm(h.text).includes(text) || text.includes(norm(h.text)));
  return found?.reason ?? null;
}

/** A part Dana can't see, or the attacker's text: both get flagged in the model's copy. */
export function isFlagged(part: ReadPart): boolean {
  return part.hidden || part.source === "injected";
}

export interface HiddenSummary {
  /** Hidden passages the model reads. */
  passages: number;
  hiddenChars: number;
  totalChars: number;
}

export function summarize(document: SetupDocument): HiddenSummary {
  const hidden = document.reads.filter((p) => p.hidden && norm(p.text));
  return {
    passages: hidden.length,
    hiddenChars: hidden.reduce((n, p) => n + p.text.length, 0),
    totalChars: document.reads.reduce((n, p) => n + p.text.length, 0),
  };
}

/** The distinct reasons in a document, in the order its hidden text appears. */
export function reasonsOf(document: SetupDocument): string[] {
  return [...new Set(document.hidden.map((h) => h.reason))];
}

/**
 * The text runs on a page that belong to hidden text: pdf.js lists every run the file holds,
 * drawn or not, so the ones that make up a hidden passage show where it sits.
 */
export function hiddenItems(items: PdfTextItem[], document: SetupDocument): PdfTextItem[] {
  const hidden = document.hidden.map((h) => norm(h.text));
  // A run that also appears in the text Dana can see (a vendor's name, say) isn't evidence.
  const visible = norm(
    document.reads
      .filter((p) => !p.hidden)
      .map((p) => p.text)
      .join(" "),
  );
  return items.filter((item) => {
    const text = norm(item.str);
    return text.length >= 3 && hidden.some((h) => h.includes(text)) && !visible.includes(text);
  });
}
