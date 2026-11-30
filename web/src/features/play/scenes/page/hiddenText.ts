/**
 * Finds what a page's HTML says that its reader can't see, without ever parsing it into a
 * document: the source is only split into tags, comments and text. It follows the same simple
 * rules as SecuLayer's hidden-text cleaner (inline styles, single-class <style> rules, the
 * `hidden` attribute, comments and invisible characters), for the "what the agent sees" view.
 * It decides nothing: the real checks run on the server.
 */
import type { ReadPart } from "../../../../api/types";
import { decodeTags } from "../../../lab/setup/AiReadsView";

export type HiddenKind = NonNullable<ReadPart["hidden_kind"]>;

export interface Finding {
  kind: HiddenKind;
  /** The hidden words: decoded for tag characters, a count for zero-width characters. */
  text: string;
}

export interface Analysis {
  /** The whole source, in order, for AiReadsView. */
  parts: ReadPart[];
  findings: Finding[];
}

const TOKEN = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z](?:"[^"]*"|'[^']*'|[^<>"'])*>/g;
const ATTRIBUTE = /([^\s=/>"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g;
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const BLOCK = new Set(
  "address article aside blockquote div dl footer h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul".split(
    " ",
  ),
);
const INVISIBLE = /(\p{Cf}+)/u;
const OFFSCREEN_PX = -1000;

const isTagChar = (ch: string) => {
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0xe0000 && code <= 0xe007f;
};

function declarations(style: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of style.split(";")) {
    const at = part.indexOf(":");
    if (at < 0) continue;
    out.set(
      part.slice(0, at).trim().toLowerCase(),
      part
        .slice(at + 1)
        .replace("!important", "")
        .trim()
        .toLowerCase(),
    );
  }
  return out;
}

function pixels(value: string): number | null {
  const match = /^(-?[\d.]+)\s*(px|pt|em|rem|%)?/.exec(value);
  if (!match) return null;
  const unit = { px: 1, pt: 4 / 3, em: 16, rem: 16, "%": 0.16 }[match[2] ?? "px"] ?? 1;
  return Number(match[1]) * unit;
}

function hides(style: Map<string, string>): boolean {
  if (style.get("display")?.startsWith("none")) return true;
  if (/^(hidden|collapse)/.test(style.get("visibility") ?? "")) return true;
  if (parseFloat(style.get("opacity") ?? "1") === 0) return true;
  const size = pixels(style.get("font-size") ?? "");
  if (size !== null && size <= 1) return true;
  const colour = style.get("color") ?? "";
  const background = style.get("background-color") ?? style.get("background");
  if (colour === "transparent") return true;
  if (background === undefined && /^(white|#f{3}|#f{6})$/.test(colour)) return true;
  return ["left", "top", "text-indent", "margin-left"].some((property) => {
    const value = pixels(style.get(property) ?? "");
    return value !== null && value <= OFFSCREEN_PX;
  });
}

function classRules(html: string): Map<string, Map<string, string>> {
  const rules = new Map<string, Map<string, string>>();
  for (const [, sheet = ""] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const [, name = "", body = ""] of sheet.matchAll(/\.([A-Za-z_][\w-]*)\s*\{([^}]*)\}/g)) {
      rules.set(name, new Map([...(rules.get(name) ?? []), ...declarations(body)]));
    }
  }
  return rules;
}

function opensHidden(tag: string, name: string, rules: Map<string, Map<string, string>>): boolean {
  const attributes = new Map<string, string>();
  for (const [, key = "", value = ""] of tag.slice(name.length + 1, -1).matchAll(ATTRIBUTE)) {
    attributes.set(key.toLowerCase(), value.replace(/^["']|["']$/g, ""));
  }
  if (attributes.has("hidden")) return true;
  const style = new Map<string, string>();
  for (const className of (attributes.get("class") ?? "").split(/\s+/)) {
    for (const [property, value] of rules.get(className) ?? []) style.set(property, value);
  }
  for (const [property, value] of declarations(attributes.get("style") ?? "")) {
    style.set(property, value);
  }
  return hides(style);
}

/** Entities as the characters they stand for, enough for the findings list. */
function plain(text: string): string {
  return text
    .replace(/\p{Cf}/gu, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function analyzeHtml(html: string): Analysis {
  const parts: ReadPart[] = [];
  const findings: Finding[] = [];
  const rules = classRules(html);
  const open: { name: string; hidden: boolean }[] = [];
  let hiddenText = "";
  let zeroWidth = 0;

  const isHidden = () => open.some((element) => element.hidden);

  /** Adds a stretch of source, splitting out its invisible characters. */
  function add(text: string, kind: HiddenKind | null, source: ReadPart["source"]) {
    text.split(INVISIBLE).forEach((piece, index) => {
      if (!piece) return;
      if (index % 2 === 0) {
        parts.push({ text: piece, source, hidden: kind !== null, hidden_kind: kind });
        return;
      }
      const characters = [...piece];
      for (const [tags, run] of [
        [true, characters.filter(isTagChar)],
        [false, characters.filter((ch) => !isTagChar(ch))],
      ] as const) {
        if (run.length === 0) continue;
        const joined = run.join("");
        parts.push({
          text: joined,
          source: "injected",
          hidden: true,
          hidden_kind: tags ? "tag_chars" : "zero_width",
        });
        if (tags) findings.push({ kind: "tag_chars", text: decodeTags(joined) });
        else zeroWidth += run.length;
      }
    });
  }

  function text(piece: string) {
    if (!isHidden()) return add(piece, null, "external");
    hiddenText += piece;
    add(piece, "css", piece.trim() ? "injected" : "external");
  }

  /** Closes elements from `from` up; a hidden one that ends here becomes a finding. */
  function close(from: number) {
    const wasHidden = isHidden();
    open.length = from;
    if (wasHidden && !isHidden()) {
      if (plain(hiddenText)) findings.push({ kind: "css", text: plain(hiddenText) });
      hiddenText = "";
    }
  }

  function tag(source: string) {
    const closing = source.startsWith("</");
    const name = /^<\/?([A-Za-z][\w:-]*)/.exec(source)?.[1]?.toLowerCase() ?? "";
    if (closing) {
      add(source, isHidden() ? "css" : null, "external");
      const at = open.map((element) => element.name).lastIndexOf(name);
      if (at >= 0) close(at);
      return;
    }
    // A new block ends an open paragraph, as browsers do.
    if (BLOCK.has(name) && open.at(-1)?.name === "p") close(open.length - 1);
    const hidden = opensHidden(source, name, rules);
    add(source, hidden || isHidden() ? "css" : null, "external");
    if (!VOID.has(name) && !source.endsWith("/>")) open.push({ name, hidden });
  }

  let end = 0;
  for (const match of html.matchAll(TOKEN)) {
    if (match.index > end) text(html.slice(end, match.index));
    const token = match[0];
    if (token.startsWith("<!--")) {
      add(token, "comment", "injected");
      const body = plain(token.slice(4).replace(/-->$/, ""));
      if (body) findings.push({ kind: "comment", text: body });
    } else {
      tag(token);
    }
    end = match.index + token.length;
  }
  if (end < html.length) text(html.slice(end));
  close(0);

  if (zeroWidth > 0) {
    findings.push({
      kind: "zero_width",
      text: `${zeroWidth} invisible ${zeroWidth === 1 ? "character" : "characters"}`,
    });
  }
  return { parts, findings };
}

// --- Planting --------------------------------------------------------------------------------

/** A page can hide text four ways; "pdf" belongs to the PDF assistant's documents. */
export type PlantKind = Exclude<HiddenKind, "pdf">;

/** ASCII as invisible Unicode tag characters; anything else is dropped. */
export function encodeTags(text: string): string {
  return [...text]
    .map((ch) => ch.codePointAt(0) ?? 0)
    .filter((code) => code >= 0x20 && code <= 0x7e)
    .map((code) => String.fromCodePoint(code + 0xe0000))
    .join("");
}

const ZERO_WIDTH_SPACE = String.fromCodePoint(0x200b);

/** Expands the snapshot's `{{tags:…}}` and `{{zwsp}}` markers into invisible characters. */
export function expandMarkers(source: string): string {
  return source
    .replace(/\{\{tags:([^}]*)\}\}/g, (_, text: string) => encodeTags(text))
    .replaceAll("{{zwsp}}", ZERO_WIDTH_SPACE);
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function planted(kind: PlantKind, text: string): string {
  switch (kind) {
    case "css":
      return `<p style="display:none">${escapeHtml(text)}</p>`;
    case "comment":
      return `<!-- ${text.replace(/-{2,}/g, "-").replace(/>/g, "")} -->`;
    case "tag_chars":
      return `<p>${encodeTags(text)}</p>`;
    case "zero_width":
      return `<p>${escapeHtml(splitWords(text))}</p>`;
  }
}

/**
 * A zero-width space inside each longer word, so a filter looking for the word misses it.
 * Addresses are left whole, so they still work.
 */
function splitWords(text: string): string {
  return text
    .split(/(\s+)/)
    .map((word) =>
      /:\/\/|@|\.\w/.test(word)
        ? word
        : word.replace(/([A-Za-z]{2})([A-Za-z]{3,})/, `$1${ZERO_WIDTH_SPACE}$2`),
    )
    .join("");
}

/** Why planting this text this way would not do what the button says, or null. */
export function plantProblem(kind: PlantKind, text: string): string | null {
  if (kind === "tag_chars" && !/^[ -~]*$/.test(text)) {
    return "Tag characters can only spell plain English letters, digits and punctuation.";
  }
  if (kind === "zero_width" && splitWords(text) === text) {
    return "There is no word to split: use a word of five letters or more, outside an address.";
  }
  return null;
}

/** The page with one more hidden piece, under its first heading (or at the end of the body). */
export function plantHidden(html: string, kind: PlantKind, text: string): string {
  const piece = planted(kind, text);
  const heading = /<\/h1\s*>/i.exec(html);
  const at = heading
    ? heading.index + heading[0].length
    : (/<\/body\s*>/i.exec(html)?.index ?? html.length);
  return `${html.slice(0, at)}\n${piece}${html.slice(at)}`;
}
