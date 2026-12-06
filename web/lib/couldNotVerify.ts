import { applyOverrides, type BlockResult, type Graph } from "@topple/core";

/**
 * The unscored claims and conclusions that did have something to read: a source that was found, or a
 * block resting on one. Their grading came out "can't verify", which is not the same as a source
 * nobody could find, so the tower shows the two apart. Scores are not touched.
 */
export function couldNotVerify(graph: Graph, results: Record<string, BlockResult>): Set<string> {
  const { graph: applied } = applyOverrides(graph);
  const found = new Set<string>();
  // Claims first, so a conclusion can look at what its claims turned out to be.
  for (const layer of ["claim", "conclusion"] as const) {
    for (const n of applied.nodes) {
      if (n.layer !== layer || results[n.id]?.state !== "unscored") continue;
      if (applied.edges.some((e) => e.to === n.id && (results[e.from]?.score != null || found.has(e.from)))) found.add(n.id);
    }
  }
  return found;
}
