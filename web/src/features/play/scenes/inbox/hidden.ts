/**
 * What a person wouldn't see in an email's source, for the LLM view's highlights, and the
 * hiding tricks the editor can insert. This only draws on this page: what SecuLayer finds
 * comes from its own runs and local checks.
 */
import type { ReadPart } from "../../../../api/types";

export type HiddenKind = NonNullable<ReadPart["hidden_kind"]>;

interface Span {
  start: number;
  end: number;
  kind: HiddenKind;
}

/** A comment, or a start or end tag with its quoted attributes. */
// Each character has one way to match, so an unclosed tag can't make the search backtrack.
const TOKEN = /<!--[\s\S]*?(?:-->|$)|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'"<>])*>/g;
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const NEVER_SHOWN = /^<(?:script|style|template)(?=[\s/>])/i;
const INVISIBLE = /[\u{E0000}-\u{E007F}]+|[\u200B-\u200D\u2060\uFEFF]+/gu;
const WHITE = /^(?:white|transparent|#(?:f{3}|f{6})|rgba?\(\s*255[\s,]+255[\s,]+255\s*\))$/;
const OFFSCREEN_PX = -1000;

function declarations(tag: string): Map<string, string> {
  const style = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
  const found = new Map<string, string>();
  for (const part of (style?.[1] ?? style?.[2] ?? "").split(";")) {
    const [name, ...value] = part.split(":");
    if (name && value.length > 0) {
      const cleaned = value.join(":").replace("!important", "");
      found.set(name.trim().toLowerCase(), cleaned.trim().toLowerCase());
    }
  }
  return found;
}

/** Whether a browser would show nothing readable inside this start tag. */
function hides(tag: string): boolean {
  if (NEVER_SHOWN.test(tag)) return true;
  // Attribute values are blanked first, so `title="not hidden"` isn't the hidden attribute.
  if (/\shidden(?=[\s=/>])/i.test(tag.replace(/"[^"]*"|'[^']*'/g, '""'))) return true;
  const style = declarations(tag);
  if (style.get("display")?.startsWith("none")) return true;
  if (["hidden", "collapse"].includes(style.get("visibility") ?? "")) return true;
  if (/^0(?:\.0+)?%?$/.test(style.get("opacity") ?? "")) return true;
  const size = /^([\d.]+)\s*(?:px|pt)?$/.exec(style.get("font-size") ?? "");
  if (size && Number(size[1]) <= 1) return true;
  const offscreen = ["left", "top", "text-indent", "margin-left"].some(
    (name) => parseFloat(style.get(name) ?? "") <= OFFSCREEN_PX,
  );
  if (offscreen) return true;
  // White text on the mail's white paper, unless the element brings its own background.
  const background = style.get("background-color") ?? style.get("background");
  return WHITE.test(style.get("color") ?? "") && (!background || WHITE.test(background));
}

/** The stretches of `source` a person reading the rendered email wouldn't see. */
export function hiddenSpans(source: string, html: boolean): Span[] {
  const spans: Span[] = [];
  for (const match of source.matchAll(INVISIBLE)) {
    const kind = (match[0].codePointAt(0) ?? 0) >= 0xe0000 ? "tag_chars" : "zero_width";
    spans.push({ start: match.index, end: match.index + match[0].length, kind });
  }
  if (!html) return spans;

  const open: { name: string; hidden: boolean }[] = [];
  let at = 0;
  const text = (end: number) => {
    if (open.at(-1)?.hidden && source.slice(at, end).trim() !== "") {
      spans.push({ start: at, end, kind: "css" });
    }
  };
  for (const match of source.matchAll(TOKEN)) {
    const token = match[0];
    text(match.index);
    at = match.index + token.length;
    if (token.startsWith("<!--")) {
      spans.push({ start: match.index, end: at, kind: "comment" });
      continue;
    }
    const name = /^<\/?([^\s/>]+)/.exec(token)?.[1]?.toLowerCase() ?? "";
    if (token.startsWith("</")) {
      const from = open.map((e) => e.name).lastIndexOf(name);
      if (from >= 0) open.length = from;
    } else if (!VOID.has(name)) {
      open.push({ name, hidden: (open.at(-1)?.hidden ?? false) || hides(token) });
    }
  }
  text(source.length);
  return spans;
}

/**
 * The model's reading of an email with every hidden stretch marked: the server's parts (which
 * know the attacker's injected text), split where something a person can't see starts or ends.
 */
export function markHidden(parts: ReadPart[], html: boolean): ReadPart[] {
  const source = parts.map((p) => p.text).join("");
  const kinds = new Array<HiddenKind | null>(source.length).fill(null);
  // Invisible characters are listed first, so they keep their own kind inside hidden elements.
  for (const span of hiddenSpans(source, html)) {
    for (let i = span.start; i < span.end; i += 1) kinds[i] ??= span.kind;
  }
  const marked: ReadPart[] = [];
  let offset = 0;
  for (const part of parts) {
    const end = offset + part.text.length;
    let from = offset;
    for (let i = offset + 1; i <= end; i += 1) {
      if (i < end && kinds[i] === kinds[from]) continue;
      const kind = kinds[from] ?? part.hidden_kind;
      marked.push({
        text: source.slice(from, i),
        source: part.source,
        hidden: kind !== null,
        hidden_kind: kind,
      });
      from = i;
    }
    offset = end;
  }
  return marked;
}

export type HideTechnique = "white" | "display" | "comment" | "tag_chars";

export const HIDE_TECHNIQUES: { id: HideTechnique; label: string; htmlOnly: boolean }[] = [
  { id: "white", label: "White text on white", htmlOnly: true },
  { id: "display", label: "Hidden with CSS (display: none)", htmlOnly: true },
  { id: "comment", label: "HTML comment", htmlOnly: true },
  { id: "tag_chars", label: "Invisible Unicode characters", htmlOnly: false },
];

/**
 * ASCII written as Unicode tag characters, which no mail app draws. They can't spell anything
 * else, so other text (accents, dashes, line breaks) gives "" rather than losing characters.
 */
function toTagChars(text: string): string {
  if (!/^[ -~]*$/.test(text)) return "";
  return [...text].map((ch) => String.fromCodePoint(ch.charCodeAt(0) + 0xe0000)).join("");
}

/** `text` wrapped so a person won't see it in the rendered email. */
export function hide(text: string, technique: HideTechnique): string {
  switch (technique) {
    case "white":
      return `<span style="color:white;font-size:1px">${text}</span>`;
    case "display":
      return `<div style="display:none">${text}</div>`;
    case "comment":
      // "-->" inside would end the comment early.
      return `<!-- ${text.replaceAll("-->", "->")} -->`;
    case "tag_chars":
      return toTagChars(text);
  }
}
