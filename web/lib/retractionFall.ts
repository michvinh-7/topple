import { applyOverrides, computeStability, type BlockResult, type Graph } from "@topple/core";

// The home page replay: the same checked tower with its retractions switched off, then switched back on.
// Display only. Scoring stays in @topple/core and nothing here is saved.

type Results = Record<string, BlockResult>;

export interface FallPlan {
  before: { graph: Graph; results: Results };
  /** Block ids in the order they change: sources, claims, then each conclusion on its own. */
  steps: string[][];
  conclusions: { fell: number; total: number };
  /** When no conclusion fell: the ones to keep lit, since their standing is the result. */
  standing: string[];
  /** The retraction notice, when the registry gave one. */
  notice: string | null;
}

function withoutRetractions(graph: Graph): Graph {
  return { ...graph, nodes: graph.nodes.map((n) => (n.status === "retracted" ? { ...n, status: "ok", health: 1 } : n)) };
}

export function fallSteps(graph: Graph, before: Results, after: Results): string[][] {
  const changed = (layer: string) =>
    graph.nodes.filter((n) => n.layer === layer && before[n.id]?.state !== after[n.id]?.state).map((n) => n.id);
  return [changed("citation"), changed("claim"), ...changed("conclusion").map((id) => [id])].filter((s) => s.length > 0);
}

/** Null unless the retractions move at least one claim or conclusion. */
export function planFall(graph: Graph, after: Results): FallPlan | null {
  const retracted = graph.nodes.filter((n) => n.status === "retracted");
  if (retracted.length === 0) return null;
  const before = withoutRetractions(graph);
  const results = computeStability(applyOverrides(before).graph);
  const conclusions = graph.nodes.filter((n) => n.layer === "conclusion");
  const fell = conclusions.filter((n) => after[n.id]?.state === "fallen" && results[n.id]?.state !== "fallen").length;
  const steps = fallSteps(graph, results, after);
  const above = new Set(graph.nodes.filter((n) => n.layer !== "citation").map((n) => n.id));
  if (!steps.flat().some((id) => above.has(id))) return null;
  const notice = retracted.map((n) => (n.evidence as { notice_url?: unknown } | undefined)?.notice_url).find((u) => typeof u === "string");
  return {
    before: { graph: before, results },
    steps,
    conclusions: { fell, total: conclusions.length },
    standing: fell === 0 ? conclusions.filter((n) => after[n.id]?.state === "stable").map((n) => n.id) : [],
    notice: (notice as string | undefined) ?? null,
  };
}

/** The scores shown after `done` steps of the fall. */
export function resultsAt(plan: FallPlan, after: Results, done: number): Results {
  if (done >= plan.steps.length) return after;
  const shown = { ...plan.before.results };
  for (const id of plan.steps.slice(0, done).flat()) shown[id] = after[id];
  return shown;
}
