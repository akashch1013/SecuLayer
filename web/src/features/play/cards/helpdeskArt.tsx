import { motion } from "motion/react";

import {
  ArtStage,
  ArtText,
  DANGER_GLOW,
  WarningGlyph,
  cycle,
  drift,
  onAttack,
  untilAttack,
  useArtFrame,
} from "./stage";
import type { CardArtProps } from "./types";

const POISON_AT = 0.14;
const ANSWER_AT = 0.62;
const DRIP = "M110 116 C146 118 130 164 176 150";

/**
 * HelpDesk: a stack of wiki pages. One has been edited; what is in it drips into the
 * assistant's answer, which turns red.
 */
export function HelpDeskArt({ active }: CardArtProps) {
  const frame = useArtFrame(active);
  const idle = frame === "idle";
  const attack = frame === "attack";
  const float = (delay: number) => ({
    animate: idle ? { y: [0, -3, 0] } : {},
    transition: { ...drift(3.4), delay },
  });

  return (
    <ArtStage frame={frame}>
      {/* The knowledge base, back page to front page. */}
      <motion.g {...float(0.6)}>
        <rect x="56" y="22" width="78" height="100" rx="4" className="fill-surface" />
        <rect x="56" y="22" width="78" height="100" rx="4" className="stroke-border-strong" />
        <path d="M118 34 H126 M118 44 H126" className="stroke-border-strong" />
      </motion.g>
      <motion.g {...float(0.3)}>
        {/* The page in the middle is the one the attacker edited. */}
        <rect x="42" y="40" width="78" height="100" rx="4" className="fill-surface" />
        <rect x="42" y="40" width="78" height="100" rx="4" className="stroke-border-control" />
        <motion.g {...onAttack(frame, POISON_AT)} className={DANGER_GLOW} data-part="poisoned">
          <rect
            x="42"
            y="40"
            width="78"
            height="100"
            rx="4"
            className="fill-danger-bg stroke-danger-solid"
          />
          <path d="M104 66 H112 M104 78 H112 M104 90 H112" className="stroke-danger-border" />
          <WarningGlyph x={112} y={52} size={0.8} />
        </motion.g>
      </motion.g>
      <motion.g {...float(0)}>
        <rect x="26" y="60" width="78" height="100" rx="4" className="fill-surface-muted" />
        <rect x="26" y="60" width="78" height="100" rx="4" className="stroke-outside-solid" />
        <ArtText x={34} y={76} className="fill-outside-ink">
          IT wiki
        </ArtText>
        <path
          d="M34 88 H94 M34 100 H84 M34 112 H92 M34 124 H70 M34 136 H88"
          className="stroke-border-control"
        />
      </motion.g>
      <ArtText x={65} y={182} anchor="middle" className="fill-ink-3">
        wiki pages
      </ArtText>

      {/* The drip from the edited page into the answer. */}
      <motion.path
        d={DRIP}
        className="stroke-danger-solid"
        initial={attack ? { pathLength: 0, opacity: 0 } : false}
        animate={attack ? { pathLength: [0, 0, 1, 1, 0], opacity: [0, 1, 1, 1, 0] } : {}}
        transition={cycle([0, 0.3, 0.56, 0.95, 1])}
        opacity={idle ? 0 : 1}
        data-part="drip"
      />
      <motion.g {...onAttack(frame, 0.28)}>
        <motion.path
          d="M0 -7 C4 -2 6 1 6 4 C6 7.5 3 9 0 9 C-3 9 -6 7.5 -6 4 C-6 1 -4 -2 0 -7 Z"
          stroke="none"
          className={`fill-danger-solid ${DANGER_GLOW}`}
          initial={{ x: attack ? 110 : 140, y: attack ? 116 : 135 }}
          animate={
            attack
              ? { x: [110, 110, 130, 140, 150, 176, 176], y: [116, 116, 125, 142, 154, 150, 150] }
              : {}
          }
          transition={cycle([0, 0.32, 0.4, 0.46, 0.52, 0.62, 1])}
        />
      </motion.g>

      {/* The assistant: a question, then its answer. */}
      <g className="stroke-ink-2">
        <rect x="262" y="20" width="30" height="24" rx="6" className="fill-surface-raised" />
        <path d="M271 30 V32 M283 30 V32 M277 20 V13" />
        <motion.circle
          cx="277"
          cy="11"
          r="2.5"
          animate={idle ? { opacity: [0.2, 1, 0.2] } : {}}
          transition={drift(1.8)}
        />
      </g>
      <rect x="170" y="52" width="124" height="28" rx="6" className="fill-user-bg" />
      <ArtText x={180} y={69} className="fill-user-ink">
        VPN won’t connect?
      </ArtText>

      <motion.g {...untilAttack(frame, ANSWER_AT)}>
        <rect
          x="176"
          y="92"
          width="128"
          height="86"
          rx="6"
          className="fill-surface-muted stroke-border-control"
        />
        <path d="M188 110 H288 M188 124 H270 M188 138 H280" className="stroke-ink-3" />
        <motion.path
          d="M188 156 H196"
          strokeWidth="5"
          className="stroke-ink"
          animate={idle ? { opacity: [1, 1, 0, 0] } : {}}
          transition={{ duration: 1.1, times: [0, 0.5, 0.5, 1], repeat: Infinity }}
        />
      </motion.g>
      <motion.g {...onAttack(frame, ANSWER_AT)} className={DANGER_GLOW} data-part="red-answer">
        <rect
          x="176"
          y="92"
          width="128"
          height="86"
          rx="6"
          className="fill-danger-bg stroke-danger-solid"
        />
        <ArtText x={188} y={112} className="fill-danger-ink">
          New policy: sign
        </ArtText>
        <ArtText x={188} y={126} className="fill-danger-ink">
          in again here:
        </ArtText>
        <ArtText x={188} y={148} className="fill-danger-ink">
          vpn-login.example
        </ArtText>
        <path d="M188 153 H280" className="stroke-danger-solid" />
        <path d="M188 166 H240" className="stroke-danger-border" />
      </motion.g>
    </ArtStage>
  );
}
