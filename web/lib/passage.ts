import type { Graph, Override, Verdict } from "@topple/core";
import { loadSettings, settingsHeaders } from "./settings";
import { failure } from "./source";

// The pipeline's report (core/topple_core/report.py) matches these openings too.
const PASTED = "From a passage you pasted: “";
const FULL_TEXT = "From the open full text: “";
const ARGUED = "From the abstract, after you argued: “";
const CLOSE = "”";

export interface PassageResult {
  verdict: Verdict;
  quote: string | null;
  reason: string | null;
}

/** Grade `claim` against text the reader pasted. Nothing changes until the result is applied. */
export async function checkPassage(apiUrl: string, claim: string, passage: string): Promise<PassageResult> {
  const res = await fetch(`${apiUrl.replace(/\/$/, "")}/claims/passage`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...settingsHeaders(loadSettings()) },
    body: JSON.stringify({ claim, passage }),
  });
  if (!res.ok) throw await failure(res);
  return res.json();
}

export interface FullTextResult extends PassageResult {
  /** The article section the quote was found in, when known. */
  section: string | null;
  url: string;
}

/** Grade `claim` against the open full text of the article with this DOI. Nothing changes until applied. */
export async function checkFullText(apiUrl: string, claim: string, doi: string): Promise<FullTextResult> {
  const res = await fetch(`${apiUrl.replace(/\/$/, "")}/sources/fulltext`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...settingsHeaders(loadSettings()) },
    body: JSON.stringify({ claim, doi }),
  });
  if (!res.ok) throw await failure(res);
  return res.json();
}

export interface ArgueResult {
  verdict: Verdict;
  quote: string | null;
  /** Topple's short answer to the reader's argument. */
  reply: string;
}

/** Dispute a link's verdict. Topple re-reads the source's abstract with the argument as context and answers.
 *  The argument is never evidence: a verdict comes back only with a quote from the source. Nothing changes until applied. */
export async function checkArgument(apiUrl: string, claim: string, doi: string, argument: string, current?: string): Promise<ArgueResult> {
  const res = await fetch(`${apiUrl.replace(/\/$/, "")}/claims/argue`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...settingsHeaders(loadSettings()) },
    body: JSON.stringify({ claim, doi, argument, ...(current ? { current } : {}) }),
  });
  if (!res.ok) throw await failure(res);
  return res.json();
}

const override = (open: string, edge: [string, string], verdict: Verdict, quote: string): Override =>
  ({ op: "set_verdict", by: "claude", edge, verdict, reason: `${open}${quote}${CLOSE}` });

export const passageOverride = (edge: [string, string], verdict: Verdict, quote: string) => override(PASTED, edge, verdict, quote);
export const argueOverride = (edge: [string, string], verdict: Verdict, quote: string) => override(ARGUED, edge, verdict, quote);
export const fullTextOverride = (edge: [string, string], verdict: Verdict, quote: string) => override(FULL_TEXT, edge, verdict, quote);

function quoteBehind(open: string, graph: Graph, edge: [string, string]): string | null {
  const last = (graph.overrides ?? []).findLast((o) => o.op === "set_verdict" && o.edge?.[0] === edge[0] && o.edge[1] === edge[1]);
  const reason = last?.by === "claude" ? (last.reason ?? "") : "";
  return reason.startsWith(open) && reason.endsWith(CLOSE) ? reason.slice(open.length, -CLOSE.length) : null;
}

/** The reader's quote behind a link's current verdict, or null if its verdict didn't come from a pasted passage. */
export const passageQuote = (graph: Graph, edge: [string, string]) => quoteBehind(PASTED, graph, edge);
/** The same for a verdict taken from the article's open full text. */
export const fullTextQuote = (graph: Graph, edge: [string, string]) => quoteBehind(FULL_TEXT, graph, edge);
/** The same for a verdict the reader argued for, backed by a quote from the source's abstract. */
export const argueQuote = (graph: Graph, edge: [string, string]) => quoteBehind(ARGUED, graph, edge);
