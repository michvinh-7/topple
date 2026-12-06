import type { BlockResult, GraphNode } from "@topple/core";
import type { BlockBox } from "../lib/layout";
import { displayName } from "../lib/names";
import { READ_TOGETHER } from "../lib/readTogether";
import { retractionUnchecked } from "../lib/tally";

/** How a block stands, in the legend's words. */
function standing(node: GraphNode, result: BlockResult, pulled: boolean, unverified: boolean): string {
  if (pulled) return "Pulled";
  if (node.status === "retracted") return "Retracted";
  if (node.status === "corrected") return "Corrected";
  if (node.status === "not_found") return "Not found";
  if (node.kind === "own_data") return "The paper's own data";
  switch (result.state) {
    case "stable":
      return retractionUnchecked(node) ? "Retraction not checked" : "Holds";
    case "wobbling":
      return "Wobbling";
    case "fallen":
      return "Fallen";
    case "excluded":
      return "Excluded";
    case "unresolved":
      return "Couldn't be checked";
    case "unscored":
      if (unverified) return "Couldn't verify";
      return node.layer === "claim" ? "Source not found" : "Not scored";
    default:
      return "Not scored";
  }
}

/**
 * The whole text of the block under the pointer or keyboard focus, which the block itself is too small to show.
 * Hidden from screen readers: the block's own name already says it.
 */
export default function BlockTip({
  box, node, result, pulled, shared, unverified, width, height,
}: {
  box: BlockBox;
  node: GraphNode;
  result: BlockResult;
  pulled: boolean;
  shared: boolean;
  unverified: boolean;
  /** The drawing's size, which `box` is measured in. */
  width: number;
  height: number;
}) {
  const percent = (v: number, of: number) => `${(v / of) * 100}%`;
  const centre = (box.x + box.w / 2) / width;
  const across =
    centre < 0.25 ? { left: percent(box.x, width) }
    : centre > 0.75 ? { right: percent(width - box.x - box.w, width) }
    : { left: percent(box.x + box.w / 2, width), transform: "translateX(-50%)" };
  const down = box.y < height / 2 ? { top: percent(box.y + box.h + 10, height) } : { bottom: percent(height - box.y + 10, height) };
  const reference = node.layer === "citation" && typeof node.evidence?.reference === "string" ? node.evidence.reference : null;
  return (
    <div
      aria-hidden="true"
      data-testid="block-tip"
      className="pointer-events-none absolute z-40 w-[min(320px,70%)] rounded-lg border border-solid border-line bg-panel px-3 py-2 text-left text-ink shadow-lg"
      style={{ ...across, ...down }}
    >
      <p className="m-0 text-xs font-semibold text-muted">{standing(node, result, pulled, unverified)}</p>
      <p className="m-0 mt-1 text-sm leading-snug [overflow-wrap:anywhere]">{displayName(node, box.id)}</p>
      {reference && <p className="m-0 mt-1 line-clamp-3 text-xs text-muted [overflow-wrap:anywhere]">{reference}</p>}
      {shared && <p className="m-0 mt-1 text-xs text-muted">{READ_TOGETHER}</p>}
    </div>
  );
}
