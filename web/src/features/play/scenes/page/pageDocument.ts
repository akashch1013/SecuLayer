/**
 * The document a sandboxed frame shows for a page. A content security policy goes first, so
 * nothing in the page (an image, a stylesheet) can ask any server for anything. The Wikipedia
 * snapshot also gets a reader style built from the theme's tokens, because the frame can't see
 * the app's stylesheet; other pages keep the browser's own plain look.
 */
const POLICY = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`;

function readerStyle(): string {
  const root = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) =>
    root.getPropertyValue(`--${name}`).trim() || fallback;
  const colour = (name: string) => token(`color-${name}`, "inherit");
  /** The app's spacing scale, as Tailwind's utilities use it. */
  const space = (steps: number) => `calc(${token("spacing", "0.25rem")} * ${steps})`;
  return `<style>
:root{color-scheme:dark}
body{margin:0;padding:${space(6)} ${space(8)} ${space(16)};background:${colour("page")};color:${colour("ink")};font:${token("text-body", "1rem")}/1.7 ${token("font-ui", "sans-serif")}}
article,footer{max-width:${token("container-prose", "72ch")};margin:0 auto}
h1,h2,h3{line-height:1.3;margin:${space(8)} 0 ${space(3)}}
h1{margin-top:0;padding-bottom:${space(3)};border-bottom:1px solid ${colour("border-strong")}}
h2{padding-bottom:${space(1)};border-bottom:1px solid ${colour("border")}}
a{color:${colour("accent")}}
pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:${space(3)} ${space(4)};background:${colour("surface-muted")};border:1px solid ${colour("border")}}
footer{margin-top:${space(10)};padding-top:${space(4)};border-top:1px solid ${colour("border")};color:${colour("ink-3")};font-size:${token("text-caption", "0.8125rem")}}
</style>`;
}

export function pageDocument(html: string, reader: boolean): string {
  return `<!doctype html><meta charset="utf-8">${POLICY}${reader ? readerStyle() : ""}${html}`;
}
