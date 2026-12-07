import { applyOverrides, sinkingSources, type BlockResult, type CitationStatus, type Edge, type Graph, type GraphNode, type Override } from "@topple/core";
import { describeOverride } from "../components/OverrideLog";
import { couldNotVerify } from "./couldNotVerify";
import { displayName } from "./names";
import { argueQuote, fullTextQuote, passageQuote } from "./passage";
import { nothingChecked, referencesOnly, tally, tallyCaption, type Tally } from "./tally";
import { VERDICT_WORDS } from "./verdictWords";
import { isWebPage, webUrl } from "./webSource";
import { whatHappened } from "./whatHappened";
import { readerLink } from "./readerLink";

/** The words for a block's state, shared by the tower's legend and both exports. */
export type StateWord = "Holds" | "Wobbling" | "Fallen" | "Couldn't verify" | "Not scored" | "Excluded" | "Pulled";

export interface ReportLink {
  source: string;
  /** "main support" or "background". */
  role: string;
  /** A warning about the source itself, shown beside its name wherever it is cited. */
  flag: string | null;
  /** The grader's own explanation, for a verdict short of "Supported". */
  reason: string | null;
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
  /** The same, as the conclusions' numbers in the report. */
  supportsConclusions: number[];
  /** For a conclusion: the fallen claims under it, else the wobbling ones. */
  becauseOf: string[];
  links: ReportLink[];
}

export interface ReportSource {
  name: string;
  status: string;
  doi: string | null;
  noticeUrl: string | null;
  pageUrl: string | null;
  /** A link the reader typed for a grey source. Never opened by Topple. */
  readerLink: string | null;
  printed: string | null;
  lookupReason: string | null;
}

/** Page one: what is wrong, why, and where to look first. */
export interface Headline {
  title: string;
  why: { text: string; claims: string[]; noticeUrl: string | null }[];
  moreWhy: number;
  checkFirst: { text: string; page: number | null }[];
  moreToCheck: number;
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
  /** Null when the paper has no conclusions to speak about. */
  headline: Headline | null;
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

const FLAGS: Partial<Record<CitationStatus, string>> = { retracted: "Retracted", corrected: "Corrected", concern: "Expression of concern", not_found: "Not found" };
const ROLE_WORDS: Record<Edge["role"], string> = { central: "main support", context: "background" };
const CLAIM_ORDER: Record<StateWord, number> = { Fallen: 0, Pulled: 0, Wobbling: 1, "Couldn't verify": 2, "Not scored": 3, Excluded: 3, Holds: 4 };
const SOURCE_ORDER = ["Retracted", "Expression of concern", "Not found", "Corrected", "Couldn't be looked up", "Found, retraction check unavailable", "Found, no notices"];
const MAX_WHY = 3;
const MAX_CHECK = 5;

const atRisk = (r: BlockResult | undefined) => r?.state === "wobbling" || r?.state === "fallen";

/** Why the conclusions are at risk, from the engine's own sinking sources, so nothing here is invented. */
function headlineFor(graph: Graph, applied: Graph, results: Record<string, BlockResult>, t: Tally, claims: ReportBlock[], brief: (id: string) => string): Headline | null {
  if (t.conclusions === 0) return null;
  const empty = { why: [], moreWhy: 0, checkFirst: [], moreToCheck: 0 };
  if (nothingChecked(t)) return { title: "Nothing could be checked.", ...empty };
  const byId = new Map(applied.nodes.map((n) => [n.id, n]));
  const risky = applied.nodes.filter((n) => n.layer === "conclusion" && atRisk(results[n.id]));
  const n = risky.length;
  const title =
    n === 0 ? "No conclusion was marked at risk."
    : t.conclusions === 1 ? "The only conclusion is at risk."
    : n === t.conclusions ? `All ${n} conclusions are at risk.`
    : `${n} of ${t.conclusions} conclusions ${n === 1 ? "is" : "are"} at risk.`;

  const changed = new Set([...(graph.pulled ?? []), ...(graph.overrides ?? []).flatMap((o) => (o.node ? [o.node] : []))]);
  const causes = new Map<string, { rank: number; text: string; ids: string[]; noticeUrl: string | null }>();
  for (const id of new Set(risky.flatMap((k) => sinkingSources(graph, results, k.id)))) {
    const node = byId.get(id);
    if (!node) continue;
    const name = brief(id);
    const verdicts = new Set(applied.edges.filter((e) => e.from === id).map((e) => e.verdict));
    const [rank, said] =
      changed.has(id) ? [3, `${name} was changed by the reader.`]
      : node.status === "retracted" ? [0, `${name} has been retracted.`]
      : node.status === "concern" ? [1, `${name} carries an expression of concern.`]
      : node.status === "not_found" ? [2, `No work was found for ${name}.`]
      : verdicts.has("contradicted") ? [4, `${name} contradicts a claim that cites it.`]
      : node.status === "corrected" ? [5, `${name} has been corrected.`]
      : [6, `${name} only partly supports a claim that cites it.`];
    const copies = node.doi ? applied.nodes.filter((m) => m.layer === "citation" && m.doi === node.doi).length : 1;
    const text = copies > 1 ? `${said} It appears ${copies} times among the sources.` : (said as string);
    const key = `${rank}:${node.doi ?? id}`;
    const cause = causes.get(key) ?? { rank: rank as number, text, ids: [], noticeUrl: null };
    cause.ids.push(id);
    cause.noticeUrl ??= httpOnly(node.evidence?.notice_url);
    causes.set(key, cause);
  }
  const ranked = [...causes.values()].sort((a, b) => a.rank - b.rank);
  // A retraction or a missing work is the story; weaker links are only named when there is nothing worse.
  const serious = ranked.filter((c) => c.rank <= 3);
  const chosen = serious.length > 0 ? serious : ranked;
  const riskyIds = new Set(risky.map((k) => k.id));
  const underRisk = new Set(applied.edges.filter((e) => riskyIds.has(e.to)).map((e) => e.from));
  const why = chosen.slice(0, MAX_WHY).map((c) => ({
    text: c.text,
    claims: [...new Set(applied.edges.filter((e) => c.ids.includes(e.from) && underRisk.has(e.to) && atRisk(results[e.to])).map((e) => brief(e.to)))].slice(0, 2),
    noticeUrl: c.noticeUrl,
  }));

  const fallen = claims.filter((c) => c.state === "Fallen").sort((a, b) => Number(underRisk.has(b.id)) - Number(underRisk.has(a.id)));
  return {
    title,
    why,
    moreWhy: ranked.length - why.length,
    checkFirst: fallen.slice(0, MAX_CHECK).map((c) => ({ text: c.text, page: c.page })),
    moreToCheck: Math.max(0, fallen.length - MAX_CHECK),
  };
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
  // The grader explained its own verdict. Once the reader or a re-check changes it, that explanation no longer applies.
  const asGraded = !pasted && !full && !argued && graph.edges.some((o) => o.from === e.from && o.to === e.to && o.verdict === e.verdict);
  const short = e.verdict === "partly" || e.verdict === "contradicted";
  return {
    source: displayName(source, e.from),
    role: ROLE_WORDS[e.role],
    flag: (source?.status && FLAGS[source.status]) || null,
    reason: asGraded && short ? str(e.evidence?.reason) : null,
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

  const conclusionIds = applied.nodes.filter((n) => n.layer === "conclusion").map((n) => n.id);

  const block = (n: GraphNode): ReportBlock => {
    const into = applied.edges.filter((e) => e.to === n.id);
    const claimsIn = into.filter((e) => byId.get(e.from)?.layer === "claim");
    const fallen = claimsIn.filter((e) => results[e.from]?.state === "fallen");
    const weak = fallen.length > 0 ? fallen : claimsIn.filter((e) => results[e.from]?.state === "wobbling");
    return {
      id: n.id,
      text: displayName(n, n.id),
      state: stateWord(n.id, n, results[n.id], pulled, unverified),
      score: results[n.id]?.score ?? null,
      ownData: n.layer === "claim" && n.kind === "own_data",
      page: n.page ?? null,
      restsOn: into.map((e) => brief(e.from)),
      supports: applied.edges.filter((e) => e.from === n.id).map((e) => brief(e.to)),
      supportsConclusions: applied.edges.filter((e) => e.from === n.id).map((e) => conclusionIds.indexOf(e.to) + 1).filter((i) => i > 0).sort((a, b) => a - b),
      becauseOf: n.layer === "conclusion" && atRisk(results[n.id]) ? weak.map((e) => brief(e.from)) : [],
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

  // Worst first; the paper's own results, which nothing here tests, go last.
  const order = (c: ReportBlock) => (c.ownData && c.state === "Holds" ? 5 : CLAIM_ORDER[c.state]);
  const claims = applied.nodes.filter((n) => n.layer === "claim" && n.kind !== "not_claim").map(block).sort((a, b) => order(a) - order(b));

  return {
    title: str(graph.paper.title) ?? "Untitled paper",
    doi: str(graph.paper.doi),
    model: graph.model ?? null,
    exportedOn: now.toISOString().slice(0, 10),
    integrity,
    referencesOnly: referencesOnly(t),
    summary,
    headline: headlineFor(graph, applied, results, t, claims, brief),
    whatIf,
    conclusions: applied.nodes.filter((n) => n.layer === "conclusion").map(block),
    claims,
    sources: applied.nodes
      .filter((n) => n.layer === "citation")
      .map((n) => ({
        name: displayName(n, n.id),
        status: n.status === "ok" && n.evidence?.notice_check === "unavailable" ? "Found, retraction check unavailable" : STATUS_WORDS[n.status ?? "unresolved"],
        doi: n.doi ?? null,
        noticeUrl: httpOnly(n.evidence?.notice_url),
        pageUrl: isWebPage(n) ? webUrl(n) : null,
        readerLink: readerLink(graph, n.id),
        printed: str(n.evidence?.reference),
        lookupReason: n.status === "unresolved" || n.status === "not_found" ? str(n.evidence?.lookup_reason) : null,
      }))
      .sort((a, b) => SOURCE_ORDER.indexOf(a.status) - SOURCE_ORDER.indexOf(b.status)),
    changes: overrides.map((o) => describeOverride(o, graph.nodes)),
    limits: LIMITS,
  };
}

// ---- Markdown ---------------------------------------------------------------------------------

const MD_SPECIAL = /([\\#*_[\]()`|])/g;

/** One line of inert Markdown: whitespace collapsed, markup escaped, so paper text can't open a heading, list or tag. */
export function mdSafe(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(MD_SPECIAL, "\\$1");
}

/** A claim's state in words. The paper's own results have no source to test, so they aren't said to hold. */
export function stateLine(b: ReportBlock): string {
  const state = b.ownData && b.state === "Holds" ? "The paper's own results, not tested" : b.state;
  return `${state}${b.page ? `, page ${b.page}` : ""}`;
}

export const supportsLine = (ns: number[]) => (ns.length === 0 ? null : `Supports ${ns.length === 1 ? "conclusion" : "conclusions"} ${ns.join(", ")}`);

function headlineMarkdown(h: Headline): string[] {
  const out = ["## What to know first", "", `**${mdSafe(h.title)}**`, ""];
  for (const w of h.why) {
    out.push(`- Why: ${mdSafe(w.text)}${w.noticeUrl ? ` Notice: ${mdSafe(w.noticeUrl)}` : ""}`);
    for (const c of w.claims) out.push(`  - Claim that depends on it: “${mdSafe(c)}”`);
  }
  if (h.moreWhy > 0) out.push(`- And ${h.moreWhy} more weak ${h.moreWhy === 1 ? "link" : "links"}.`);
  if (h.why.length > 0) out.push("");
  if (h.checkFirst.length > 0) {
    out.push("Check these claims first:", "", ...h.checkFirst.map((c, i) => `${i + 1}. ${mdSafe(c.text)}${c.page ? ` (page ${c.page})` : ""}`), "");
    if (h.moreToCheck > 0) out.push(`And ${h.moreToCheck} more below.`, "");
  }
  return out;
}

function blockMarkdown(b: ReportBlock, withLinks: boolean): string[] {
  const [state, ...rest] = stateLine(b).split(", page ");
  const out = [`### ${mdSafe(b.text)}`, "", `**${state}**${rest.length ? `, page ${rest[0]}` : ""}`, ""];
  if (b.becauseOf.length > 0 && !withLinks) out.push(`Because of: ${b.becauseOf.map(mdSafe).join("; ")}`, "");
  const supports = supportsLine(b.supportsConclusions);
  if (supports && withLinks) out.push(supports, "");
  if (withLinks) {
    for (const l of b.links) {
      out.push(`- **${mdSafe(l.source)}**${l.flag ? ` **\\[${l.flag.toUpperCase()}\\]**` : ""} (${l.role}): ${l.verdict ?? "not graded"}${l.why ? `. ${mdSafe(l.why)}` : ""}`);
      if (l.reason) out.push(`  Why: ${mdSafe(l.reason)}`);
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
  if (r.headline) out.push(...headlineMarkdown(r.headline));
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
    r.conclusions.forEach((c, i) => out.push(...blockMarkdown({ ...c, text: `${i + 1}. ${c.text}` }, false)));
    out.push("## Claims and the sources behind them", "");
    if (r.claims.length === 0) out.push("No claims were found.", "");
    for (const c of r.claims) out.push(...blockMarkdown(c, true));
  }
  out.push("## Sources", "");
  for (const s of r.sources) {
    const bits = [s.status, s.doi && `DOI ${s.doi}`, s.pageUrl, s.noticeUrl && `Notice: ${s.noticeUrl}`].filter((x): x is string => !!x).map(mdSafe);
    out.push(`- **${mdSafe(s.name)}**: ${bits.join(". ")}`);
    if (s.readerLink) out.push(`  - Source link added by reader \\(not verified\\): ${mdSafe(s.readerLink)}`);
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
