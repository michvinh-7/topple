import type { BlockResult, Graph, GraphNode } from "@topple/core";
import { isWebPage } from "./webSource";

/** The source was found, but nobody could ask whether it has been retracted: it scores as healthy, unproven. */
export const retractionUnchecked = (n: GraphNode) =>
  n.layer === "citation" && n.status === "ok" && n.evidence?.notice_check === "unavailable";

export interface Tally {
  sources: number;
  retracted: number;
  notFound: number;
  /** Sources whose lookup never resolved: nothing is known about them either way. */
  unresolved: number;
  /** Of those, the web pages, which Topple does not check. */
  webPages: number;
  /** Edges from a citation whose verdict is cant_verify. */
  cantVerify: number;
  /** Sources found whose retraction check never ran. */
  unchecked: number;
  conclusionsAtRisk: number;
  conclusions: number;
  claims: number;
}

/** Counts for the tally caption and panel. Pass the graph after applyOverrides, plus the scores for it. */
export function tally(graph: Graph, results: Record<string, BlockResult>): Tally {
  const citations = new Set<string>();
  const t: Tally = { sources: 0, retracted: 0, notFound: 0, unresolved: 0, webPages: 0, cantVerify: 0, unchecked: 0, conclusionsAtRisk: 0, conclusions: 0, claims: 0 };
  for (const n of graph.nodes) {
    if (n.layer === "citation") {
      citations.add(n.id);
      t.sources++;
      if (n.status === "retracted") t.retracted++;
      if (n.status === "not_found") t.notFound++;
      if (n.status === "unresolved") t.unresolved++;
      if (isWebPage(n)) t.webPages++;
      if (retractionUnchecked(n)) t.unchecked++;
    } else if (n.layer === "claim") {
      t.claims++;
    } else if (n.layer === "conclusion") {
      t.conclusions++;
      const state = results[n.id]?.state;
      if (state === "wobbling" || state === "fallen") t.conclusionsAtRisk++;
    }
  }
  for (const e of graph.edges) {
    if (e.verdict === "cant_verify" && citations.has(e.from)) t.cantVerify++;
  }
  return t;
}

/** Nothing was looked up at all: "no conclusions at risk" would be a false all-clear. */
export const nothingChecked = (t: Tally) => t.unresolved === t.sources && (t.sources > 0 || t.conclusions > 0);

/** Only a reference list was read: sources, with no claims or conclusions above them. */
export const referencesOnly = (t: Tally) => t.sources > 0 && t.claims === 0 && t.conclusions === 0;

/** What to say in place of "no conclusions at risk" when there is no all-clear to give. */
export function noAllClear(t: Tally): string | null {
  if (nothingChecked(t)) return t.sources === 0 ? "No sources found, so nothing was checked" : "Nothing could be checked";
  return referencesOnly(t) ? "Reference list only: no claims were read" : null;
}

/** Why nothing could be checked, when web pages are part of the reason. */
export function webPagesNote(t: Tally): string | null {
  if (!nothingChecked(t) || t.webPages === 0) return null;
  const which =
    t.webPages < t.sources
      ? `${t.webPages} of ${t.sources} sources ${t.webPages === 1 ? "is a web page" : "are web pages"}`
      : t.sources === 1
        ? "The only source is a web page"
        : t.sources === 2
          ? "Both sources are web pages"
          : `All ${t.sources} sources are web pages`;
  return `${which}, which Topple doesn't check yet. It looks sources up in research databases.`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The tally caption, e.g. "4 sources, 1 retracted, 1 not found, 2 links can't verify". Zero counts are omitted except sources. */
export function tallyCaption(t: Tally): string {
  const parts = [plural(t.sources, "source", "sources")];
  if (t.retracted) parts.push(`${t.retracted} retracted`);
  if (t.notFound) parts.push(`${t.notFound} not found`);
  if (t.unresolved) parts.push(`${t.unresolved} couldn't be looked up`);
  if (t.unchecked) parts.push(`${t.unchecked} not checked for retraction`);
  if (t.cantVerify) parts.push(`${plural(t.cantVerify, "link", "links")} can't verify`);
  return parts.join(", ");
}
