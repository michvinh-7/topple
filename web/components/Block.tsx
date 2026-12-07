"use client";

import type { BlockResult, GraphNode } from "@topple/core";
import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { BlockBox } from "../lib/layout";
import { inkFor, stateStyle } from "../lib/style";
import { useTheme } from "../lib/theme";
import { displayName } from "../lib/names";
import { motionFor } from "../lib/motion";
import { retractionUnchecked } from "../lib/tally";

const CHAR_W = 7; // approximate glyph width at 12px
const PAD = 8;
const GLYPH_RESERVE = 16; // room kept free at the right edge for the status glyph
const DOTS_RESERVE = 17; // room before the label's right edge for the "…" dots
const AUTHOR_YEAR = /^(.+?) ((?:19|20)\d\d[a-z]?)$/;
/** How long a click waits for a second one before it opens the block. */
export const DOUBLE_CLICK_MS = 300;

/** Does `text` need more than `w` px of label room (approximate glyph widths)? Then it is clipped and shows a "…" cue. */
function overflows(text: string, w: number): boolean {
  const max = Math.max(1, Math.floor((w - 2 * PAD) / CHAR_W));
  return text.length > max;
}

export interface BlockProps {
  box: BlockBox;
  node: GraphNode;
  result: BlockResult;
  selected: boolean;
  dimmed: boolean;
  /** Outside the replay's focus: no wobble, so it doesn't compete with the fall. */
  still?: boolean;
  highlighted: boolean;
  pinned?: boolean;
  pulled?: boolean;
  /** Several sources, each covering part of the claim: shown for a person to read, scoring unchanged. */
  shared?: boolean;
  /** Unscored although a source was read: its own colour and word. */
  unverified?: boolean;
  onSelect(id: string): void;
  onPull(id: string): void;
  onHover(id: string | null): void;
}

export default function Block({
  box,
  node,
  result,
  selected,
  dimmed,
  still = false,
  highlighted,
  pinned = false,
  pulled = false,
  shared = false,
  unverified = false,
  onSelect,
  onPull,
  onHover,
}: BlockProps) {
  const { id, x, y, w, h, layer } = box;
  const theme = useTheme();
  const style = stateStyle(result.state, node.kind ?? undefined, theme, unverified);
  const full = displayName(node);
  const ownData = layer === "claim" && node.kind === "own_data";
  const textFill = inkFor(theme);
  const unchecked = result.state === "stable" && retractionUnchecked(node);
  // Colour is never the only signal: fallen also tilts and is outlined, unresolved shows "?".
  const glyph = result.state === "fallen" ? "✕" : result.state === "unresolved" ? "?" : null;
  const labelW = glyph || shared ? w - GLYPH_RESERVE : w;
  // A source label too wide for its block goes on two lines, so the year is never what gets cut.
  const split = layer === "citation" && overflows(full, labelW) ? AUTHOR_YEAR.exec(full) : null;
  const cut = overflows(split ? split[1] : full, labelW);
  const baseline = y + (ownData || split ? 19 : 27);
  const clipW = Math.max(1, labelW - PAD - (cut ? DOTS_RESERVE : 4));
  const reducedMotion = useReducedMotion() ?? false;
  const m = motionFor(result, pulled, { layer, width: w, reducedMotion: reducedMotion || still });
  const animate = m.fall
    ? { rotate: 12, y: 10, x: 0, opacity: 1, transition: { duration: 0.6 } }
    : m.rotateAmplitude > 0
      ? {
          rotate: [-m.rotateAmplitude, m.rotateAmplitude],
          x: 0,
          y: 0,
          opacity: 1,
          transition: { rotate: { repeat: Infinity, repeatType: "mirror" as const, duration: m.periodMs / 1000, ease: "easeInOut" as const } },
        }
      : { rotate: 0, x: 0, y: m.slideY, opacity: 1, transition: { duration: 0.6 } };
  const pullable = layer !== "conclusion";
  // A double-click pulls and a single click opens, so a click on a pullable block waits to see which it was.
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });
  useEffect(() => () => clearTimeout(waiting.current), []);
  const click = (e: { detail: number }) => {
    clearTimeout(waiting.current);
    // detail 0: not from a pointer (assistive technology), so no second click is coming.
    if (!pullable || e.detail === 0) onSelect(id);
    else if (e.detail === 1) waiting.current = setTimeout(() => select.current(id), DOUBLE_CLICK_MS);
  };

  return (
    <g
      data-id={id}
      data-dimmed={dimmed ? "true" : undefined}
      data-highlight={highlighted ? "true" : undefined}
      role="button"
      tabIndex={0}
      aria-label={`${full} — ${unverified ? "couldn't verify" : result.state}${shared ? ", read its sources together" : ""}${unchecked ? ", not checked for retraction" : ""}${pinned ? ", pinned" : ""}`}
      aria-pressed={selected}
      opacity={style.opacity * (dimmed ? 0.3 : 1)}
      className="block"
      onClick={click}
      onDoubleClick={
        pullable
          ? () => {
              clearTimeout(waiting.current);
              onPull(id);
            }
          : undefined
      }
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(id);
        }
      }}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(id)}
      onBlur={() => onHover(null)}
    >
      {/* Pivot on the block itself: a fill-box centre would include the full width of a clipped long label. */}
      <motion.g data-slide={m.slideY} initial={false} animate={animate} style={{ transformBox: "view-box", originX: `${x + w / 2}px`, originY: `${y + h / 2}px` }}>
      {highlighted && (
        <rect
          x={x - 3}
          y={y - 3}
          width={w + 6}
          height={h + 6}
          rx={7}
          fill="none"
          stroke="#2563eb"
          strokeWidth={3}
          strokeOpacity={0.7}
        />
      )}
      <rect x={x} y={y} width={w} height={h} rx={4} fill={style.fill} />
      {style.pattern === "hatch" && <rect x={x} y={y} width={w} height={h} rx={4} fill="url(#hatch)" />}
      {style.outline && (
        <rect x={x} y={y} width={w} height={h} rx={4} fill="none" stroke={textFill} strokeWidth={2} strokeDasharray="5 3" />
      )}
      {unchecked && (
        <rect x={x + 2} y={y + 2} width={w - 4} height={h - 4} rx={3} fill="none" stroke={textFill} strokeWidth={1.5} strokeDasharray="5 3" data-unchecked="true" />
      )}
      {result.state === "fallen" && (
        <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx={3} fill="none" stroke={textFill} strokeWidth={2} />
      )}
      {selected && (
        <rect x={x - 1} y={y - 1} width={w + 2} height={h + 2} rx={5} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={3} />
      )}
      {/* The whole name is the text (so it always matches the accessible name); a clip keeps it clear of the dots and glyph. */}
      <clipPath id={`clip-${id}`}>
        <rect x={x + PAD} y={y} width={clipW} height={split ? 23 : h} />
        {split && <rect x={x + PAD} y={y + 23} width={Math.max(1, labelW - PAD - 4)} height={h - 23} />}
      </clipPath>
      <text x={x + PAD} y={baseline} fontSize={12} fill={textFill} clipPath={`url(#clip-${id})`} data-label="true">
        {split ? (
          <>
            <tspan x={x + PAD} y={baseline}>{`${split[1]} `}</tspan>
            <tspan x={x + PAD} y={y + 35}>{split[2]}</tspan>
          </>
        ) : (
          full
        )}
      </text>
      {cut && (
        <g aria-hidden="true" fill={textFill} data-cut="true">
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={x + labelW - 14 + i * 4} cy={baseline - 2} r={1.1} />
          ))}
        </g>
      )}
      {glyph && (
        <text x={x + w - PAD} y={y + (ownData ? 19 : 27)} fontSize={14} fontWeight={700} textAnchor="end" fill={textFill} aria-hidden="true" data-glyph="true">
          {glyph}
        </text>
      )}
      {shared && (
        <g aria-hidden="true" data-read-together="true" fill="none" stroke={textFill} strokeWidth={1.8} strokeLinecap="round">
          <circle cx={x + w - PAD - 8} cy={y + 20} r={4.5} />
          <path d={`M ${x + w - PAD - 4.7} ${y + 23.3} L ${x + w - PAD} ${y + 28}`} />
        </g>
      )}
      {pinned && (
        <text x={x + w - 18} y={y + 16} fontSize={12} aria-hidden="true">
          📌
        </text>
      )}
      {ownData && (
        <text x={x + PAD} y={y + 35} fontSize={10} fontWeight={700} fill={textFill} aria-hidden="true">
          Own data
        </text>
      )}
      <rect className="focus-ring" data-focus-ring="true" x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={7} />
      </motion.g>
    </g>
  );
}
