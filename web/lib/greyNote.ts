import type { BlockResult, Graph } from "@topple/core";
import { isWebPage } from "./webSource";

export interface GreyNote {
  title: string;
  detail: string;
  /** The first grey source a claim rests on, which is where a passage can be checked; null if there is none. */
  first: string | null;
}

/**
 * Why some sources are grey. A source the reader has since coloured, pulled or excluded is no longer grey.
 * Pass the graph after applyOverrides, plus the scores for it.
 */
export function greyNote(graph: Graph, results: Record<string, BlockResult>): GreyNote | null {
  const sources = graph.nodes.filter((n) => n.layer === "citation");
  const grey = sources.filter((n) => n.status === "unresolved" && results[n.id]?.state === "unresolved");
  if (grey.length === 0) return null;
  const web = grey.filter(isWebPage).length;
  const which =
    web === 0
      ? ""
      : web === grey.length
        ? web === 1 ? " It is a web page." : " All of them are web pages."
        : ` ${web} of these ${web === 1 ? "is a web page" : "are web pages"}.`;
  const claims = new Set(graph.nodes.filter((n) => n.layer === "claim").map((n) => n.id));
  return {
    title: `${grey.length} of ${sources.length} ${grey.length === 1 ? "sources is" : "sources are"} grey: not checked, which doesn't mean wrong.`,
    detail: `Topple looks sources up in research databases.${which}`,
    first: grey.find((n) => graph.edges.some((e) => e.from === n.id && claims.has(e.to)))?.id ?? null,
  };
}
