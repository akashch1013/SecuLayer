// @vitest-environment node
/**
 * Every colour and font comes from src/styles/tokens.css, which defines the dark terminal
 * theme. Anywhere else in src, raw colour values, font-family declarations and Tailwind's
 * default palette, radius and shadow classes are errors.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const WEB = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(WEB, "src");
const TOKENS = join(SRC, "styles", "tokens.css");
const SCANNED = /\.(ts|tsx|js|jsx|css|html)$/;

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white";

const FORBIDDEN: { name: string; pattern: RegExp }[] = [
  {
    name: "hex colour",
    pattern: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/,
  },
  { name: "rgb()/rgba()", pattern: /\brgba?\(/ },
  { name: "hsl()/hsla()", pattern: /\bhsla?\(/ },
  { name: "oklch()/oklab()/lab()/lch()/color()", pattern: /\b(?:oklch|oklab|lab|lch|color)\(/ },
  { name: "font-family declaration", pattern: /font-family\s*:|fontFamily\b/ },
  { name: "arbitrary font utility", pattern: /\bfont-\[/ },
  {
    name: "default Tailwind palette class",
    pattern: new RegExp(
      `\\b(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|fill|stroke|from|via|to|shadow|divide|accent|caret|decoration|placeholder)-(?:${PALETTE})(?:-\\d{2,3})?(?![\\w-])`,
    ),
  },
  {
    name: "default Tailwind radius class",
    pattern: /\brounded(?:-[trblse]{1,2})?-(?:xs|sm|md|lg|xl|2xl|3xl|4xl|full)\b/,
  },
  { name: "default Tailwind shadow class", pattern: /\bshadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner)\b/ },
];

function findViolations(text: string): string[] {
  const found: string[] = [];
  text.split("\n").forEach((line, index) => {
    for (const { name, pattern } of FORBIDDEN) {
      if (pattern.test(line)) found.push(`line ${index + 1}: ${name}: ${line.trim()}`);
    }
  });
  return found;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return SCANNED.test(entry.name) ? [path] : [];
  });
}

/** The theme's opaque colour tokens, exactly. */
const COLOUR_TOKENS: Record<string, string> = {
  page: "#060B0C",
  surface: "#0A1214",
  "surface-muted": "#0F191B",
  "surface-raised": "#142224",
  border: "#1B2B2E",
  "border-strong": "#2B4044",
  "border-control": "#5C7A7F",
  ink: "#E2F3EE",
  "ink-2": "#A8C0BA",
  "ink-3": "#86A09A",
  accent: "#3DFF94",
  "accent-hover": "#8CFFBE",
  "accent-subtle": "#0B2A1B",
  "danger-ink": "#FF7A7A",
  "danger-bg": "#2B0D10",
  "danger-border": "#8A2A31",
  "danger-solid": "#FF4D5A",
  "outside-ink": "#FFC861",
  "outside-bg": "#271C07",
  "outside-border": "#8F6516",
  "outside-solid": "#FFB02E",
  "safe-ink": "#4DF79E",
  "safe-bg": "#0A2617",
  "safe-border": "#1F7D4C",
  "safe-solid": "#2EE884",
  "dev-ink": "#B2C2D3",
  "dev-bg": "#101820",
  "dev-border": "#2E3C4A",
  "user-ink": "#D9A6FF",
  "user-bg": "#1E1230",
  "user-border": "#5F3D86",
};

/** Translucent tokens: defined, and only as rgb() with an alpha. */
const TRANSLUCENT_TOKENS = ["overlay", "grid", "scan"];

/** Non-colour tokens other parts of the UI build on. */
const OTHER_TOKENS = [
  "--shadow-popover",
  "--shadow-glow-safe",
  "--shadow-glow-danger",
  "--shadow-glow-outside",
  "--text-hero",
  "--duration-glitch",
  "--duration-blink",
  "--duration-scan",
];

const DURATIONS = ["hover", "expand", "reveal", "pulse", "glitch", "blink", "scan"];

function sRgbLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [sRgbLuminance(a), sRgbLuminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe("design tokens", () => {
  it("the detector catches each forbidden pattern", () => {
    const samples = [
      'style={{ color: "#fff" }}',
      "color: #10151c;",
      "background: rgb(0 0 0);",
      "color: hsl(0 0% 0%);",
      "color: oklch(0.5 0.1 200);",
      "font-family: Inter, sans-serif;",
      "style={{ fontFamily: 'Roboto' }}",
      'className="bg-blue-500 text-white"',
      'className="border-zinc-200"',
      'className="rounded-xl"',
      'className="rounded-full"',
      'className="shadow-lg"',
    ];
    for (const sample of samples) {
      expect(findViolations(sample), sample).not.toEqual([]);
    }
    const allowed = [
      'href="#main"',
      'className="bg-page text-ink border-border rounded-card shadow-popover"',
      'className="rounded-round bg-accent text-danger-ink border-l-outside-border"',
      "color: var(--color-ink);",
    ];
    for (const sample of allowed) {
      expect(findViolations(sample), sample).toEqual([]);
    }
  });

  it("no file in web/src outside tokens.css uses raw colours, fonts or default classes", () => {
    const problems = sourceFiles(SRC)
      .filter((path) => path !== TOKENS)
      .flatMap((path) =>
        findViolations(readFileSync(path, "utf8")).map((p) => `${relative(WEB, path)} ${p}`),
      );
    expect(problems).toEqual([]);
  });

  it("tokens.css clears Tailwind's built-in theme before defining the tokens", () => {
    const css = readFileSync(TOKENS, "utf8");
    for (const namespace of ["color", "font", "radius", "shadow"]) {
      expect(css).toContain(`--${namespace}-*: initial;`);
    }
  });

  it("tokens.css defines exactly the theme's colour tokens, with their exact values", () => {
    const css = readFileSync(TOKENS, "utf8");
    const defined = new Map(
      [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [
        m[1],
        m[2]?.toUpperCase(),
      ]),
    );
    for (const [name, hex] of Object.entries(COLOUR_TOKENS)) {
      expect(defined.get(name), `--color-${name}`).toBe(hex);
    }
    const every = [...css.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1]);
    expect(new Set(every)).toEqual(new Set([...Object.keys(COLOUR_TOKENS), ...TRANSLUCENT_TOKENS]));
  });

  it("tokens.css defines the translucent, shadow, type and motion tokens", () => {
    const css = readFileSync(TOKENS, "utf8");
    for (const name of TRANSLUCENT_TOKENS) {
      expect(css, `--color-${name}`).toMatch(
        new RegExp(`--color-${name}:\\s*rgb\\(\\d+ \\d+ \\d+ / 0?\\.\\d+\\);`),
      );
    }
    for (const token of OTHER_TOKENS) {
      expect(css, token).toMatch(new RegExp(`${token}:`));
    }
  });

  it("every duration is zero under prefers-reduced-motion", () => {
    const css = readFileSync(TOKENS, "utf8");
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced.length).toBeLessThan(css.length);
    for (const name of DURATIONS) {
      expect(css, `--duration-${name}`).toMatch(new RegExp(`--duration-${name}:\\s*[1-9]\\d*ms;`));
      expect(reduced, `--duration-${name}`).toMatch(new RegExp(`--duration-${name}:\\s*0ms;`));
    }
  });

  it("the theme is dark and its text pairs meet WCAG AA", () => {
    const c = COLOUR_TOKENS;
    expect(sRgbLuminance(c.page!)).toBeLessThan(0.01);
    const pairs: [string, string][] = [
      ["ink", "page"],
      ["ink-2", "page"],
      ["ink-3", "page"],
      ["ink-3", "surface"],
      ["ink-3", "surface-muted"],
      ["ink-3", "surface-raised"],
      ["accent", "page"],
      ["page", "accent"],
      ["page", "accent-hover"],
      ["accent", "accent-subtle"],
      ["danger-ink", "danger-bg"],
      ["danger-ink", "page"],
      ["outside-ink", "outside-bg"],
      ["safe-ink", "safe-bg"],
      ["user-ink", "user-bg"],
      ["dev-ink", "dev-bg"],
      ["ink-3", "danger-bg"],
      ["ink-3", "outside-bg"],
      ["ink-3", "accent-subtle"],
      ["page", "danger-solid"],
      ["page", "safe-solid"],
      ["page", "outside-solid"],
    ];
    for (const [fg, bg] of pairs) {
      expect(contrast(c[fg]!, c[bg]!), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    // Control borders are non-text UI: 3:1.
    expect(contrast(c["border-control"]!, c.page!)).toBeGreaterThanOrEqual(3);
    expect(contrast(c["border-control"]!, c.surface!)).toBeGreaterThanOrEqual(3);
  });

  it("tokens.css loads JetBrains Mono for display and code, and Atkinson Hyperlegible for text", () => {
    const css = readFileSync(TOKENS, "utf8");
    expect(css).toContain('@import "@fontsource-variable/atkinson-hyperlegible-next"');
    expect(css).toContain('@import "@fontsource-variable/jetbrains-mono"');
    expect(css).not.toContain("atkinson-hyperlegible-mono");
    expect(css).toMatch(/--font-display:\s*"JetBrains Mono Variable"/);
    expect(css).toMatch(/--font-ui:\s*"Atkinson Hyperlegible Next Variable"/);
    expect(css).toMatch(/--font-mono:\s*"JetBrains Mono Variable"/);
  });
});
