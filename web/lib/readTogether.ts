import { applyOverrides, type BlockResult, type Graph } from "@topple/core";

export const READ_TOGETHER = "Each source covers only part of this sentence. Read them together.";

const DAMAGED = new Set(["retracted", "corrected", "not_found"]);

/**
 * A shaky claim whose several sources are each graded alone against the whole sentence, with nothing
 * wrong with any of them. It is marked for a person to read; no verdict or score changes.
 */
export function readTogether(graph: Graph, id: string, result: BlockResult | undefined): boolean {
  if (result?.state !== "wobbling") return false;
  const { graph: applied, pins } = applyOverrides(graph);
  const node = applied.nodes.find((n) => n.id === id);
  if (node?.layer !== "claim" || node.kind === "own_data") return false;
  const pulled = new Set(applied.pulled ?? []);
  if (pulled.has(id) || id in pins) return false;
  const edges = applied.edges.filter((e) => e.to === id);
  if (edges.length < 2 || !edges.some((e) => e.verdict === "partly")) return false;
  return edges.every((e) => {
    const source = applied.nodes.find((n) => n.id === e.from);
    return e.verdict !== "contradicted" && !pulled.has(e.from) && !DAMAGED.has(source?.status ?? "");
  });
}
