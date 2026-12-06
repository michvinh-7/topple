import { applyOverrides, type BlockResult, type CitationStatus, type Edge, type Graph, type GraphNode, type Override } from "@topple/core";
import { describeOverride } from "../components/OverrideLog";
import { couldNotVerify } from "./couldNotVerify";
import { displayName } from "./names";
import { argueQuote, fullTextQuote, passageQuote } from "./passage";
import { referencesOnly, tally, tallyCaption } from "./tally";
import { VERDICT_WORDS } from "./verdictWords";
import { isWebPage, webUrl } from "./webSource";
import { whatHappened } from "./whatHappened";

/** The words for a block's state, shared by the tower's legend and both exports. */
export type StateWord = "Holds" | "Wobbling" | "Fallen" | "Couldn't verify" | "Not scored" | "Excluded" | "Pulled";

export interface ReportLink {
  source: string;
  role: string;
  /** Null for a link no one has graded. */
  verdict: string | null;
  quote: string | null;
  /** Where the quote came from, when it did not come from the abstract. */
  origin: string | null;
  /** Why nothing could be verified, in plain words. */
  why: string | null;
  noticeUrl: string | null;
}

export interface ReportBlock {
  id: string;
  text: string;
  state: StateWord;
  score: number | null;
  /** The paper's own results (no source behind them). */
  ownData: boolean;
  page: number | null;
  /** Names of the blocks below it that it rests on, and above it that rest on it. */
  restsOn: string[];
  supports: string[];
  links: ReportLink[];
}

export interface ReportSource {
  name: string;
  status: string;
  doi: string | null;
  noticeUrl: string | null;
  pageUrl: string | null;
  printed: string | null;
  lookupReason: string | null;
}

export interface Report {
  title: string;
  doi: string | null;
  model: string | null;
  exportedOn: string;
  integrity: string | null;
  /** Only a reference list was read: there are no claims or conclusions to report. */
  referencesOnly: boolean;
  summary: string[];
  /** Set when sources were pulled or a link overridden: the numbers are not the paper as checked. */
  whatIf: { pulled: string[]; effect: string | null } | null;
  conclusions: ReportBlock[];
  claims: ReportBlock[];
  sources: ReportSource[];
  changes: string[];
  limits: string[];
}

const STATUS_WORDS: Record<CitationStatus, string> = {
  ok: "Found, no notices",
  corrected: "Corrected",
  concern: "Expression of concern",
  retracted: "Retracted",
  not_found: "Not found",
  unresolved: "Couldn't be looked up",
};

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const httpOnly = (v: unknown): string | null => {
  const s = str(v);
  return s && /^https?:\/\//i.test(s) ? s : null;
};

export const LIMITS = [
  "Scores test the paper's sources, not its own experiments.",
  "A check of a whole paper grades from abstracts. A link marked as checked from a pasted passage or the open full text was re-checked at the reader's request; every verdict needs a word-for-word quote.",
  "\"Couldn't verify\" links are left out of the score, so missing evidence never props a block up or knocks it down.",
  "Retractions are the ones public registries record. A problem nobody has recorded won't show up.",
];

function stateWord(id: string, node: GraphNode, result: BlockResult | undefined, pulled: Set<string>, unverified: Set<string>): StateWord {
  if (pulled.has(id)) return "Pulled";
  const state = result?.state;
  if (state === "excluded") return "Excluded";
  if (state === "stable") return "Holds";
  if (state === "wobbling") return "Wobbling";
  if (state === "fallen") return "Fallen";
  return unverified.has(id) && node.layer !== "citation" ? "Couldn't verify" : "Not scored";
}

function linkFor(graph: Graph, e: Edge, source: GraphNode | undefined): ReportLink {
  const pair: [string, string] = [e.from, e.to];
  const pasted = passageQuote(graph, pair);
  const full = fullTextQuote(graph, pair);
  const argued = argueQuote(graph, pair);
  const quote = pasted ?? full ?? argued ?? str(e.evidence?.quote);
  const unverifiable = !e.verdict || e.verdict === "cant_verify";
  let why: string | null = null;
  if (unverifiable && !quote && source) {
    if (isWebPage(source)) why = "A web page, which Topple doesn't check.";
    else if (source.status === "unresolved") why = "The source couldn't be looked up, so nothing was read.";
    else if (source.status === "not_found") why = "No work was found for this reference.";
    else why = str(e.evidence?.reason);
  }
  return {
    source: displayName(source, e.from),
    role: e.role,
    verdict: e.verdict ? VERDICT_WORDS[e.verdict] : null,
    quote,
    origin: pasted ? "a passage pasted by the reader" : argued ? "the abstract, after the reader argued the point" : full ? "the open full text, checked at the reader's request" : null,
    why,
    noticeUrl: httpOnly(source?.evidence?.notice_url),
  };
}

/** Everything the exports say, worked out once from the graph and its scores. `now` only dates the report. */
export function buildReport(graph: Graph, results: Record<string, BlockResult>, now: Date = new Date()): Report {
  const applied = applyOverrides(graph).graph;
  const byId = new Map(applied.nodes.map((n) => [n.id, n]));
  const pulled = new Set(graph.pulled ?? []);
  const unverified = couldNotVerify(graph, results);
  const name = (id: string) => displayName(byId.get(id), id);
  // A conclusion can rest on long sentences; the lines naming what it rests on stay short.
  const brief = (id: string) => {
    const s = name(id);
    return s.length > 90 ? `${s.slice(0, 89)}…` : s;
  };

  const block = (n: GraphNode): ReportBlock => {
    const into = applied.edges.filter((e) => e.to === n.id);
    return {
      id: n.id,
      text: displayName(n, n.id),
      state: stateWord(n.id, n, results[n.id], pulled, unverified),
      score: results[n.id]?.score ?? null,
      ownData: n.layer === "claim" && n.kind === "own_data",
      page: n.page ?? null,
      restsOn: into.map((e) => brief(e.from)),
      supports: applied.edges.filter((e) => e.from === n.id).map((e) => brief(e.to)),
      links: into.filter((e) => byId.get(e.from)?.layer === "citation").map((e) => linkFor(graph, e, byId.get(e.from))),
    };
  };

  const t = tally(applied, results);
  const summary = [tallyCaption(t)];
  if (t.conclusions > 0) summary.push(`${t.conclusionsAtRisk} of ${t.conclusions} ${t.conclusions === 1 ? "conclusion" : "conclusions"} at risk`);
  const hidden = Array.isArray(graph.integrity.hidden_text) ? graph.integrity.hidden_text.length : 0;
  const flagged = graph.integrity.status;
  const integrity =
    hidden > 0 || (typeof flagged === "string" && flagged !== "clean")
      ? `This document's text was flagged${hidden > 0 ? ` (${hidden} hidden items found)` : ""}. It is shown for review and never changes a score.`
      : null;

  const pulledNames = [...pulled].map(name);
  const overrides: Override[] = graph.overrides ?? [];
  const whatIf = pulledNames.length > 0 || overrides.length > 0 ? { pulled: pulledNames, effect: whatHappened(graph) } : null;

  return {
    title: str(graph.paper.title) ?? "Untitled paper",
    doi: str(graph.paper.doi),
    model: graph.model ?? null,
    exportedOn: now.toISOString().slice(0, 10),
    integrity,
    referencesOnly: referencesOnly(t),
    summary,
    whatIf,
    conclusions: applied.nodes.filter((n) => n.layer === "conclusion").map(block),
    claims: applied.nodes.filter((n) => n.layer === "claim" && n.kind !== "not_claim").map(block),
    sources: applied.nodes
      .filter((n) => n.layer === "citation")
      .map((n) => ({
        name: displayName(n, n.id),
        status: n.status === "ok" && n.evidence?.notice_check === "unavailable" ? "Found, retraction check unavailable" : STATUS_WORDS[n.status ?? "unresolved"],
        doi: n.doi ?? null,
        noticeUrl: httpOnly(n.evidence?.notice_url),
        pageUrl: isWebPage(n) ? webUrl(n) : null,
        printed: str(n.evidence?.reference),
        lookupReason: n.status === "unresolved" || n.status === "not_found" ? str(n.evidence?.lookup_reason) : null,
      })),
    changes: overrides.map(describeOverride),
    limits: LIMITS,
  };
}

// ---- Markdown ---------------------------------------------------------------------------------

const MD_SPECIAL = /([\\#*_[\]()`|])/g;

/** One line of inert Markdown: whitespace collapsed, markup escaped, so paper text can't open a heading, list or tag. */
export function mdSafe(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(MD_SPECIAL, "\\$1");
}

const score = (s: number | null) => (s === null ? "" : ` (score ${s.toFixed(2)})`);

function blockMarkdown(b: ReportBlock, withLinks: boolean): string[] {
  const out = [`### ${mdSafe(b.text)}`, "", `**${b.state}**${score(b.score)}${b.ownData ? ", the paper's own data" : ""}${b.page ? `, page ${b.page}` : ""}`, ""];
  if (b.restsOn.length > 0 && !withLinks) out.push(`Rests on: ${b.restsOn.map(mdSafe).join("; ")}`, "");
  if (b.supports.length > 0 && withLinks) out.push(`Supports: ${b.supports.map(mdSafe).join("; ")}`, "");
  if (withLinks) {
    for (const l of b.links) {
      out.push(`- **${mdSafe(l.source)}** (${l.role}): ${l.verdict ?? "not graded"}${l.why ? `. ${mdSafe(l.why)}` : ""}`);
      if (l.quote) out.push(`  > “${mdSafe(l.quote)}”${l.origin ? ` (from ${l.origin})` : ""}`);
      if (l.noticeUrl) out.push(`  Notice: ${mdSafe(l.noticeUrl)}`);
    }
    if (b.links.length > 0) out.push("");
  }
  return out;
}

export function reportMarkdown(r: Report): string {
  const out = [`# ${mdSafe(r.title)}`, ""];
  out.push(`*Topple report, exported ${r.exportedOn}${r.model ? `. Graded with ${mdSafe(r.model)}` : ""}.*`, "");
  if (r.doi) out.push(`DOI: ${mdSafe(r.doi)}`, "");
  if (r.integrity) out.push(`**Integrity warning:** ${mdSafe(r.integrity)}`, "");
  out.push("## Summary", "", ...r.summary.map((s) => `- ${mdSafe(s)}`), "");
  if (r.whatIf) {
    out.push("## What-if: this is not the paper as checked", "");
    if (r.whatIf.pulled.length > 0) out.push(`Pulled: ${r.whatIf.pulled.map(mdSafe).join("; ")}`, "");
    if (r.whatIf.effect) out.push(mdSafe(r.whatIf.effect), "");
  }
  if (r.referencesOnly) {
    out.push("Only the reference list was read, so there are no claims or conclusions to check. Each source was looked up and checked for retraction.", "");
  } else {
    out.push("## Conclusions", "");
    if (r.conclusions.length === 0) out.push("No conclusions were found in this paper.", "");
    for (const c of r.conclusions) out.push(...blockMarkdown(c, false));
    out.push("## Claims and the sources behind them", "");
    if (r.claims.length === 0) out.push("No claims were found.", "");
    for (const c of r.claims) out.push(...blockMarkdown(c, true));
  }
  out.push("## Sources", "");
  for (const s of r.sources) {
    const bits = [s.status, s.doi && `DOI ${s.doi}`, s.pageUrl, s.noticeUrl && `Notice: ${s.noticeUrl}`].filter((x): x is string => !!x).map(mdSafe);
    out.push(`- **${mdSafe(s.name)}**: ${bits.join(". ")}`);
    if (s.printed) out.push(`  - As printed: ${mdSafe(s.printed)}`);
    if (s.lookupReason) out.push(`  - ${mdSafe(s.lookupReason)}`);
  }
  out.push("", "## Changes made to this tower", "");
  out.push(...(r.changes.length > 0 ? r.changes.map((c) => `- ${mdSafe(c)}`) : ["- None"]), "");
  out.push("## Limits", "", ...r.limits.map((l) => `- ${mdSafe(l)}`), "");
  return out.join("\n");
}

/** A file name for the download: the paper's title, plain letters only. */
export function reportFileName(r: Report, ext: string): string {
  const slug = r.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return `topple-report-${slug || "paper"}.${ext}`;
}
