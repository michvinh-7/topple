import { applyOverrides, computeStability, STABLE_MIN, type BlockResult, type Graph } from "@topple/core";
import { fallSteps } from "./retractionFall";

// A paper page's replay: the tower as it would stand if every source held up, then what the check found.
// Display only. Scoring stays in @topple/core and nothing here is saved.

export interface CheckPlan {
  before: { graph: Graph; results: Record<string, BlockResult> };
  steps: string[][];
  /** Blocks to keep lit: the ones that change and what changes them. */
  focus: ReadonlySet<string>;
  /** Cause to effect, as "from>to". */
  links: ReadonlySet<string>;
  summary: string;
  notice: string | null;
}

/** Retractions, corrections, missing sources and weak verdicts set aside. What couldn't be checked stays as it is. */
function allHolding(graph: Graph): Graph {
  return {
    ...graph,
    nodes: graph.nodes.map((n) => (n.layer === "citation" && n.status && n.status !== "unresolved" ? { ...n, status: "ok", health: 1 } : n)),
    edges: graph.edges.map((e) => (e.verdict === "partly" || e.verdict === "contradicted" ? { ...e, verdict: "supported" } : e)),
  };
}

const score = (graph: Graph) => computeStability(applyOverrides(graph).graph);

function summarize(graph: Graph, after: Record<string, BlockResult>): string {
  const ends = graph.nodes.filter((n) => n.layer === "conclusion");
  const count = (state: string) => ends.filter((n) => after[n.id]?.state === state).length;
  const [fell, wobbling, total] = [count("fallen"), count("wobbling"), ends.length];
  const of = (n: number) => `${n} of ${total} conclusion${total === 1 ? "" : "s"}`;
  const words: string[] = [];
  if (fell) words.push(`${of(fell)} fell.`);
  if (fell && wobbling) words.push(`${wobbling} more ${wobbling === 1 ? "wobbles" : "wobble"}.`);
  if (!fell && wobbling) words.push(`${of(wobbling)} ${wobbling === 1 ? "wobbles" : "wobble"}. None fell.`);
  if (!fell && !wobbling && total) words.push("No conclusion fell or wobbles.");
  if (graph.nodes.some((n) => n.status === "retracted")) {
    const without = score({ ...graph, nodes: graph.nodes.map((n) => (n.status === "retracted" ? { ...n, status: "ok", health: 1 } : n)) });
    if (ends.every((n) => without[n.id]?.state === after[n.id]?.state)) words.push("The retraction on its own changes no conclusion.");
  }
  return words.join(" ");
}

/** Null when every block already stands as it would if every source held up. */
export function planCheck(graph: Graph, after: Record<string, BlockResult>): CheckPlan | null {
  const holding = allHolding(graph);
  const results = score(holding);
  const steps = fallSteps(graph, results, after);
  if (steps.length === 0) return null;
  const changed = new Set(steps.flat());
  const causes = graph.edges.filter((e) => {
    if (!changed.has(e.to)) return false;
    const source = after[e.from]?.score;
    return e.verdict === "partly" || e.verdict === "contradicted" || (typeof source === "number" && source < STABLE_MIN);
  });
  // A long paper has dozens of weak links, too many to follow. Lines go only where they tell the story: what leads
  // to a changed conclusion, and what a retracted or missing source did. Other changed blocks stay lit without lines.
  const reaching = new Set(graph.nodes.filter((n) => n.layer === "conclusion" && changed.has(n.id)).map((n) => n.id));
  // Two passes walk the two layers: into the conclusions, then into their claims.
  for (let pass = 0; pass < 2; pass++) for (const e of causes) if (reaching.has(e.to)) reaching.add(e.from);
  const gone = new Set(graph.nodes.filter((n) => n.status === "retracted" || n.status === "not_found").map((n) => n.id));
  const drawn = causes.filter((e) => reaching.has(e.to) || gone.has(e.from));
  const links = new Set(drawn.map((e) => `${e.from}>${e.to}`));
  const focus = new Set([...changed, ...drawn.map((e) => e.from)]);
  const notice = graph.nodes
    .filter((n) => n.status === "retracted")
    .map((n) => (n.evidence as { notice_url?: unknown } | undefined)?.notice_url)
    .find((u) => typeof u === "string");
  return { before: { graph: holding, results }, steps, focus, links, summary: summarize(graph, after), notice: (notice as string | undefined) ?? null };
}
