import { clsx } from "clsx";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { Term } from "../../../components/Term";
import type { GlossaryId } from "../../../content/glossary";

type Segment = string | { term: GlossaryId; text: string };

/** The five lines that say what the project is. */
export const HERO_LINES: Segment[][] = [
  ["AI agents now read your email, browse the web and answer your customers."],
  ["Everything they read can talk back."],
  [
    "One hidden sentence can hijack them: that's ",
    { term: "promptInjection", text: "prompt injection" },
    ".",
  ],
  ["SecuLayer is a five-layer shield for agentic AI, AI agents and support chatbots."],
  ["Don't take our word for it: break one yourself."],
];

const length = (segment: Segment) =>
  typeof segment === "string" ? segment.length : segment.text.length;

const total = (segments: Segment[]) => segments.reduce((sum, s) => sum + length(s), 0);

/** Where each segment starts in the whole typed text, line by line. */
const STARTS = HERO_LINES.map((line, lineIndex) => {
  const lineStart = total(HERO_LINES.slice(0, lineIndex).flat());
  return line.map((_, index) => lineStart + total(line.slice(0, index)));
});
const TOTAL = total(HERO_LINES.flat());

const TICK_MS = 20;
const MS_PER_CHAR = 10;

/** How many characters are typed so far. Any key press or click shows the rest at once. */
function useTyping(instant: boolean): number {
  const [typed, setTyped] = useState(0);
  const done = instant || typed >= TOTAL;

  useEffect(() => {
    if (done) return;
    // Elapsed time, not a tick count: a busy main thread (the 3D scene) can't slow the typing.
    const start = Date.now();
    const timer = window.setInterval(
      () => setTyped(Math.floor((Date.now() - start) / MS_PER_CHAR)),
      TICK_MS,
    );
    const finish = () => setTyped(TOTAL);
    window.addEventListener("keydown", finish);
    window.addEventListener("pointerdown", finish);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", finish);
      window.removeEventListener("pointerdown", finish);
    };
  }, [done]);

  return instant ? TOTAL : Math.min(typed, TOTAL);
}

/**
 * Text typed up to `count`. The rest is there but invisible, so the layout never moves and
 * screen readers get the whole line from the start.
 */
function Typed({ text, count, caret }: { text: string; count: number; caret: boolean }) {
  return (
    <>
      {text.slice(0, count)}
      {caret && (
        <span aria-hidden="true" className="relative">
          <span className="caret absolute" />
        </span>
      )}
      {count < text.length && <span className="opacity-0">{text.slice(count)}</span>}
    </>
  );
}

/** The hero's five lines, typed out like terminal output (shown at once under reduced motion). */
export function TypedLines() {
  const typed = useTyping(Boolean(useReducedMotion()));

  return (
    <div data-testid="hero-lines" data-typing={typed < TOTAL ? "true" : "false"}>
      {HERO_LINES.map((line, lineIndex) => {
        const segments = line.map((segment, index) => {
          const start = STARTS[lineIndex]![index]!;
          const size = length(segment);
          const count = Math.max(0, Math.min(size, typed - start));
          const caret = typed >= start && typed < start + size;
          const text = typeof segment === "string" ? segment : segment.text;
          const content = <Typed text={text} count={count} caret={caret} />;
          return typeof segment === "string" ? (
            <span key={index}>{content}</span>
          ) : (
            <Term key={index} id={segment.term}>
              {content}
            </Term>
          );
        });
        return (
          <p
            key={lineIndex}
            className={clsx(
              "pointer-events-auto mx-auto mt-2 w-fit",
              lineIndex === HERO_LINES.length - 1 && "font-semibold text-ink",
            )}
          >
            {segments}
          </p>
        );
      })}
    </div>
  );
}
