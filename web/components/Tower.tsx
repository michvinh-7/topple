"use client";

import { useCallback, useContext, useId, useMemo, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { applyOverrides } from "@topple/core";
import { layoutTower } from "../lib/layout";
import { displayName } from "../lib/names";
import { slotUsable, TipSlot } from "../lib/tipSlot";
import type { TowerState } from "../lib/towerState";
import { useCompact } from "../lib/useCompact";
import Block from "./Block";
import BlockTip from "./BlockTip";
import ErrorBanner from "./ErrorBanner";
import { readTogether } from "../lib/readTogether";
import { couldNotVerify } from "../lib/couldNotVerify";

const ROW_LABELS: [string, string][] = [
  ["conclusion", "conclusions"],
  ["claim", "claims"],
  ["citation", "sources"],
];

export interface TowerProps {
  state: TowerState;
  selected: string | null;
  highlight?: string[];
  /** During the replay: the blocks the retraction changes. The rest are dimmed, and lines join cause to effect. */
  focus?: ReadonlySet<string> | null;
  /** The lines to draw, as "from>to". Without it, lines join fallen blocks. */
  links?: ReadonlySet<string>;
  /** Scores that decide which sources stay on screen, so blocks hold their places while the shown scores change. */
  layoutResults?: TowerState["results"];
  onSelect(id: string): void;
  onPull(id: string): void;
}

/** The block, everything it rests on, and everything resting on it (directional, transitive). */
function supportPath(edges: { from: string; to: string }[], id: string): Set<string> {
  const set = new Set([id]);
  const walk = (start: string, next: (e: { from: string; to: string }) => [string, string]) => {
    const stack = [start];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const e of edges) {
        const [a, b] = next(e);
        if (a === cur && !set.has(b)) {
          set.add(b);
          stack.push(b);
        }
      }
    }
  };
  walk(id, (e) => [e.to, e.from]); // what it rests on
  walk(id, (e) => [e.from, e.to]); // what rests on it
  return set;
}

function hiddenCount(integrity: Record<string, unknown>): number | null {
  const hidden = Array.isArray(integrity.hidden_text) ? integrity.hidden_text.length : 0;
  const status = integrity.status;
  const bad = (status !== undefined && status !== null && status !== "clean") || hidden > 0;
  return bad ? hidden : null;
}

export default function Tower({ state, selected, highlight = [], focus = null, links, layoutResults, onSelect, onPull }: TowerProps) {
  const [hover, setHover] = useState<string | null>(null);
  const slot = useContext(TipSlot);
  // Decided as the pointer arrives: the row above the tower if it can be seen, else a box by the block.
  const [docked, setDocked] = useState(false);
  const onHover = useCallback(
    (id: string | null) => {
      setHover(id);
      if (id) setDocked(slotUsable(slot));
    },
    [slot],
  );
  const [listOpen, setListOpen] = useState(false);
  const listId = useId();
  // One applied view (reclassify, exclude, edge ops) drives colours, labels, edges and pins.
  const applied = useMemo(() => applyOverrides(state.graph), [state.graph]);
  const nodes = useMemo(() => new Map(applied.graph.nodes.map((n) => [n.id, n])), [applied]);
  const edges = applied.graph.edges;
  const pinned = useMemo(() => new Set(Object.keys(applied.pins)), [applied]);
  const compact = useCompact();
  const layout = useMemo(
    () => layoutTower(applied.graph, { results: layoutResults ?? state.results, pinned, compact }),
    [applied, layoutResults, state.results, pinned, compact],
  );
  const pulledIds = useMemo(() => new Set(state.graph.pulled ?? []), [state.graph]);
  const lit = useMemo(() => (hover ? supportPath(edges, hover) : null), [edges, hover]);
  const marked = useMemo(() => new Set(highlight), [highlight]);
  const unverified = useMemo(() => couldNotVerify(state.graph, state.results), [state.graph, state.results]);

  const hidden = hiddenCount(state.graph.integrity);
  const cracked = hidden !== null;
  const slabY = layout.slab.y;
  const slabH = layout.slab.h;
  const height = layout.height;
  const overflow = layout.overflow;
  // Row labels: the top of each layer's first row, in drawing units (scaled with the SVG as percentages).
  const rowLabels = useMemo(() => {
    const rows: { layer: string; text: string; y: number; h: number }[] = [];
    if (layout.compact) return rows; // the phone tower has no gutter for row labels
    for (const [layer, text] of ROW_LABELS) {
      const boxes = layout.blocks.filter((b) => b.layer === layer);
      if (boxes.length === 0) continue;
      rows.push({ layer, text, y: Math.min(...boxes.map((b) => b.y)), h: boxes[0].h });
    }
    return rows;
  }, [layout]);
  const toggleList = () => setListOpen((o) => !o);
  // Not for the selected block: its panel already shows everything, and on a phone a tap both hovers and selects.
  const tipBox = hover && hover !== selected ? layout.blocks.find((b) => b.id === hover) : undefined;
  const tipNode = tipBox && nodes.get(tipBox.id);
  const tipResult = tipBox && state.results[tipBox.id];
  // A line appears once both its ends have fallen, so the cascade draws itself upwards.
  const causes = useMemo(() => {
    if (!focus) return [];
    const boxes = new Map(layout.blocks.map((b) => [b.id, b]));
    const down = (id: string) => focus.has(id) && state.results[id]?.state === "fallen";
    const hit = (id: string) => down(id) || state.results[id]?.state === "wobbling";
    return edges.flatMap((e) => {
      const from = boxes.get(e.from);
      const to = boxes.get(e.to);
      // A named line shows as soon as the block it explains has changed.
      if (!from || !to || !(links ? links.has(`${e.from}>${e.to}`) && hit(e.to) : down(e.from) && down(e.to))) return [];
      // Fallen blocks have moved: sources slide down half a block, the others drop 10 units.
      const x1 = from.x + from.w / 2;
      const y1 = from.y + (!down(e.from) ? 0 : from.layer === "citation" ? from.h / 2 : 10);
      const x2 = to.x + to.w / 2;
      const y2 = to.y + to.h + (down(e.to) ? 10 : 0);
      // Bow the line even when the two blocks nearly touch, so short links don't lie flat on each other.
      const bow = Math.max(28, (y1 - y2) / 2);
      return [{ key: `${e.from}>${e.to}`, d: `M${x1} ${y1} C${x1} ${y1 - bow} ${x2} ${y2 + bow} ${x2} ${y2}` }];
    });
  }, [focus, links, layout, edges, state.results]);
  const tip = tipBox && tipNode && tipResult && (
    <BlockTip
      box={tipBox}
      node={tipNode}
      result={tipResult}
      pulled={pulledIds.has(tipBox.id)}
      shared={readTogether(state.graph, tipBox.id, tipResult)}
      unverified={unverified.has(tipBox.id)}
      width={layout.width}
      height={height}
      docked={docked && slot !== null}
    />
  );
  const crack = `M${layout.width * 0.3} ${slabY} l12 ${slabH * 0.4} l-9 ${slabH * 0.25} l14 ${slabH * 0.35} M${layout.width * 0.7} ${slabY} l-10 ${slabH * 0.5} l11 ${slabH * 0.5}`;

  return (
    <div className="tower">
      {cracked && (
        <div className="mb-3">
          <ErrorBanner
            kind="hidden"
            message={`Hidden text found in this document — it is shown for review and never changes any score.${hidden > 0 ? ` (${hidden} found)` : ""}`}
          />
        </div>
      )}
      <div
        className="tower-frame"
        style={{ maxWidth: layout.width, "--tower-ratio": layout.width / height } as CSSProperties}
        data-compact={layout.compact ? "true" : undefined}
        onKeyDown={(e) => e.key === "Escape" && setHover(null)}
      >
      {rowLabels.map((r) => (
        <span
          key={r.layer}
          aria-hidden="true"
          className="tower-row-label"
          style={{ top: `${(r.y / height) * 100}%`, height: `${(r.h / height) * 100}%` }}
        >
          {r.text}
        </span>
      ))}
      <svg
        width="100%"
        viewBox={`0 0 ${layout.width} ${height}`}
        style={{ aspectRatio: `${layout.width} / ${height}` }}
        role="group"
        aria-label="Evidence tower"
      >
        <defs>
          {/* Hatch stripes use the theme's stripe colour; the base grey comes from stateStyle. */}
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" style={{ stroke: "var(--block-unscored-stripe)" }} strokeWidth="3" />
          </pattern>
        </defs>
        {layout.blocks.map((box) => {
          const node = nodes.get(box.id);
          const result = state.results[box.id];
          if (!node || !result) return null;
          return (
            <Block
              key={box.id}
              box={box}
              node={node}
              result={result}
              selected={selected === box.id}
              dimmed={lit ? !lit.has(box.id) : focus !== null && !focus.has(box.id)}
              still={focus !== null && !focus.has(box.id)}
              highlighted={marked.has(box.id)}
              pinned={pinned.has(box.id)}
              pulled={pulledIds.has(box.id)}
              shared={readTogether(state.graph, box.id, result)}
              unverified={unverified.has(box.id)}
              onSelect={onSelect}
              onPull={onPull}
              onHover={onHover}
            />
          );
        })}
        {causes.map((c) => (
          <path key={c.key} d={c.d} pathLength={1} className="cause-link" data-cause-link={c.key} aria-hidden="true" />
        ))}
        {overflow && (
          <g
            role="button"
            tabIndex={0}
            aria-label={`+${overflow.count} more`}
            aria-expanded={listOpen}
            aria-controls={listOpen ? listId : undefined}
            className="overflow-chip"
            onClick={toggleList}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleList();
              }
            }}
          >
            <rect x={overflow.x} y={overflow.y} width={overflow.w} height={overflow.h} rx={4} style={{ fill: "var(--panel)", stroke: "var(--muted)" }} />
            <text x={overflow.x + overflow.w / 2} y={overflow.y + 27} fontSize={13} style={{ fill: "var(--text)" }} textAnchor="middle">
              {`+${overflow.count} more`}
            </text>
          </g>
        )}
        <g data-testid="slab" data-cracked={cracked ? "true" : "false"}>
          <rect x={0} y={slabY} width={layout.width} height={slabH} rx={3} style={{ fill: "var(--line)", stroke: "var(--muted)" }} />
          {cracked && <path d={crack} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={2} strokeLinejoin="bevel" />}
        </g>
      </svg>
      {tip && (docked && slot ? createPortal(tip, slot) : tip)}
      </div>
      {overflow && listOpen && (
        <ul id={listId} className="overflow-list" aria-label="Hidden citations">
          {overflow.ids.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => {
                  setListOpen(false);
                  onSelect(id);
                }}
              >
                {`${displayName(nodes.get(id), id)} — ${state.results[id]?.state ?? "unknown"}`}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
