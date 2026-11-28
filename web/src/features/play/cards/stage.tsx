/**
 * What the four card scenes share, so they look like one set: a 320 × 200 stage, 2-unit
 * rounded strokes, theme colours only, and the same three frames.
 *
 * - "static": reduced motion. One still picture of the attack having landed.
 * - "idle": the calm app, moving only slightly.
 * - "attack": the card is hovered or focused; the whole attack plays on a loop.
 */
import { useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export type ArtFrame = "static" | "idle" | "attack";

export function useArtFrame(active: boolean): ArtFrame {
  const reduced = useReducedMotion();
  if (reduced) return "static";
  return active ? "attack" : "idle";
}

/** Seconds for one pass of an attack. */
const CYCLE = 4.8;

/** One looping pass of an attack; `times` places each keyframe within it (0 to 1). */
export function cycle(times: number[]) {
  return { duration: CYCLE, times, repeat: Infinity, ease: "linear" as const };
}

/** A slow, endless idle movement. */
export function drift(seconds: number) {
  return { duration: seconds, repeat: Infinity, ease: "easeInOut" as const };
}

/**
 * Props for a part that belongs to the attack: it appears at `at` in the attack, is there in
 * the still frame, and is away while idle.
 */
export function onAttack(frame: ArtFrame, at: number) {
  if (frame !== "attack") return { opacity: frame === "static" ? 1 : 0 };
  return {
    initial: { opacity: 0 },
    animate: { opacity: [0, 0, 1, 1, 0] },
    transition: cycle([0, at, at + 0.05, 0.95, 1]),
  };
}

/** The reverse of `onAttack`: the calm part the attack replaces at `at`. */
export function untilAttack(frame: ArtFrame, at: number) {
  if (frame !== "attack") return { opacity: frame === "static" ? 0 : 1 };
  return {
    initial: { opacity: 1 },
    animate: { opacity: [1, 1, 0, 0, 1] },
    transition: cycle([0, at, at + 0.05, 0.95, 1]),
  };
}

export function ArtStage({ frame, children }: { frame: ArtFrame; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 320 200"
      aria-hidden="true"
      focusable="false"
      data-frame={frame}
      className="h-full w-full font-mono"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Corner brackets: the same targeting frame around every scene. */}
      <path
        d="M8 22 V8 H22 M298 8 H312 V22 M312 178 V192 H298 M22 192 H8 V178"
        className="stroke-border-strong"
      />
      {/* A new key per frame, so each one starts from its first keyframe. */}
      <g key={frame}>{children}</g>
    </svg>
  );
}

/** Text drawn in a scene. Decorative: the whole stage is hidden from assistive technology. */
export function ArtText({
  x,
  y,
  size = 9,
  className = "fill-ink-2",
  anchor = "start",
  children,
}: {
  x: number;
  y: number;
  size?: number;
  className?: string;
  anchor?: "start" | "middle" | "end";
  children: ReactNode;
}) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} className={className} stroke="none">
      {children}
    </text>
  );
}

/** The warning triangle every scene uses for "this is the injection", centred on (x, y). */
export function WarningGlyph({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M0 -13 L14 11 H-14 Z" className="fill-danger-bg stroke-danger-solid" />
      <path d="M0 -5 V2 M0 6.5 V7" className="stroke-danger-ink" />
    </g>
  );
}

/** A soft glow around something that has gone wrong. */
export const DANGER_GLOW = "drop-shadow-art-danger";
