import type { ReactNode } from "react";
import { applyOverrides, type CitationStatus, type Edge, type GraphNode, type Override, type Verdict } from "@topple/core";
import { isWebPage, webUrl } from "../lib/webSource";
import { couldNotVerify } from "../lib/couldNotVerify";
import type { TowerState } from "../lib/towerState";
import { displayName } from "../lib/names";
import EdgeOverrides from "./EdgeOverrides";
import OverrideLog from "./OverrideLog";
import OverrideMenu from "./OverrideMenu";
import ArgueBox from "./ArgueBox";
import FullTextCheck from "./FullTextCheck";
import GreyPassage from "./GreyPassage";
import { readerLink } from "../lib/greyPassage";
import PassageCheck from "./PassageCheck";
import { Badge, type BadgeTone } from "./ui/badge";
import { Button } from "./ui/button";
import { Sheet, SheetTitle } from "./ui/sheet";
import { Hint } from "./ui/tooltip";
import { retractionUnchecked } from "../lib/tally";
import { READ_TOGETHER, readTogether } from "../lib/readTogether";
import { argueQuote, fullTextQuote, passageQuote } from "../lib/passage";
import { VERDICT_WORDS } from "../lib/verdictWords";

export interface BlockCardProps {
  state: TowerState;
  id: string;
  sinking: string[];
  onPull(id: string): void;
  onRestore(id: string): void;
  onClose(): void;
  onApply(ops: Override[]): void;
}

const STATUS_WORDS: Record<CitationStatus, string> = {
  ok: "No notices",
  corrected: "Corrected",
  concern: "Expression of concern",
  retracted: "Retracted",
  not_found: "Not found",
  unresolved: "Unresolved",
};

function noticeUrl(n: GraphNode | undefined): string | null {
  const u = n?.evidence?.notice_url;
  return typeof u === "string" && u !== "" ? u : null;
}

function evidenceText(n: GraphNode | undefined, key: string): string | null {
  const v = n?.evidence?.[key];
  return typeof v === "string" && v !== "" ? v : null;
}

function isHttp(url: string): boolean {
  try {
    const p = new URL(url).protocol;
    return p === "http:" || p === "https:";
  } catch {
    return false;
  }
}

function Notice({ url }: { url: string }) {
  return isHttp(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-danger underline">
      Retraction / notice
    </a>
  ) : (
    <span>
      Retraction / notice: {url}
    </span>
  );
}

const VERDICT_TONE: Record<Verdict, BadgeTone> = { supported: "ok", partly: "warn", contradicted: "danger", cant_verify: "muted" };
const STATE_TONE: Record<string, BadgeTone> = { stable: "ok", wobbling: "warn", fallen: "danger" };

/** Red panel for a retracted source; the link is the only way out and always opens in a new tab. */
function RetractedPanel({ url }: { url: string | null }) {
  return (
    <div role="note" className="mt-2 rounded-lg border border-solid border-danger bg-danger/10 p-3 text-sm">
      <p className="m-0 font-semibold text-danger">This source has been retracted.</p>
      <p className="m-0 mt-1 text-muted">Anything that rests on it can no longer count on it.</p>
      {url && (
        <p className="m-0 mt-1">
          <Notice url={url} />
        </p>
      )}
    </div>
  );
}

/** What was and wasn't read for a link with no verdict, in the order the checks happen. */
const WEB_NOT_CHECKED = "Topple doesn't check web pages yet, so nothing was read.";

function PageLink({ source }: { source: GraphNode }) {
  const url = webUrl(source);
  return url ? (
    <p className="m-0 mt-1">
      <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">Open the page</a>
    </p>
  ) : null;
}

function whyUnverified(source: GraphNode, reason: string): [string, string] {
  if (isWebPage(source)) return [WEB_NOT_CHECKED, "It looks sources up in research databases only."];
  if (source.status === "unresolved") return ["This source couldn't be matched in the registries, so nothing was read.", ""];
  if (source.status === "not_found") return ["No work was found for this reference, so nothing was read.", ""];
  if (reason.startsWith("No abstract")) return ["Topple found no abstract for this source, so nothing was read.", ""];
  if (reason.startsWith("Not graded")) return [reason, ""];
  if (/^(Grading unavailable|Could not be checked)/.test(reason)) return ["This link wasn't graded.", reason];
  if (reason.startsWith("Quote ")) return ["The quote offered wasn't found word for word in the abstract, so no verdict was kept.", ""];
  if (reason.startsWith("Only the abstract")) return [reason, ""];
  if (reason) return ["Only the abstract was read, and it doesn't settle this claim.", reason];
  return ["Nothing has been graded for this link.", ""];
}

function doiUrl(doi: string): string {
  return `https://doi.org/${encodeURI(doi).replace(/[?#]/g, encodeURIComponent)}`;
}

function CantVerifyPanel({ source, reason }: { source: GraphNode; reason: string }) {
  const [what, why] = whyUnverified(source, reason);
  return (
    <div role="note" className="mt-2 rounded-lg border border-solid border-line bg-stage p-3 text-sm text-muted">
      <p className="m-0 font-semibold text-ink">Can&apos;t verify</p>
      <p className="m-0 mt-1">{what}</p>
      {why && <p className="m-0 mt-1">{why}</p>}
      <p className="m-0 mt-1">It is left out of the score and never props this block up or knocks it down.</p>
      {isWebPage(source) && <PageLink source={source} />}
      {source.doi && (
        <p className="m-0 mt-1">
          <a href={doiUrl(source.doi)} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline">Open the source</a>
        </p>
      )}
    </div>
  );
}

function EdgeEvidence({ edge, source, pasted, fromFullText, argued }: { edge: Edge; source: GraphNode | undefined; pasted: string | null; fromFullText: string | null; argued: string | null }) {
  const quote = pasted ?? fromFullText ?? argued ?? edge.evidence?.quote;
  const url = noticeUrl(source);
  const retracted = source?.status === "retracted";
  const hasQuote = typeof quote === "string" && quote !== "";
  const unverifiable = source?.layer === "citation" && (!edge.verdict || edge.verdict === "cant_verify");
  const reason = typeof edge.evidence?.reason === "string" ? edge.evidence.reason : "";
  return (
    <>
      {hasQuote && (
        <blockquote className="card-quote m-0 mt-2 border-0 border-l-2 border-solid border-accent bg-stage px-3 py-2 font-serif text-[15px] italic leading-relaxed">{`“${quote}”`}</blockquote>
      )}
      {pasted && <p className="m-0 mt-1 text-sm text-muted">From a passage you pasted. Topple can&apos;t confirm it comes from this source.</p>}
      {argued && !pasted && !fromFullText && <p className="m-0 mt-1 text-sm text-muted">From the source&apos;s abstract, after you argued the point. Topple re-read it with your reasoning.</p>}
      {fromFullText && <p className="m-0 mt-1 text-sm text-muted">From the article&apos;s open full text on Europe PMC, checked at your request.</p>}
      {retracted ? (
        <RetractedPanel url={url} />
      ) : (
        <>
          {!hasQuote && url && (
            <p className="m-0 mt-2 text-sm">
              <Notice url={url} />
            </p>
          )}
          {!hasQuote && !url && unverifiable && <CantVerifyPanel source={source} reason={reason} />}
          {!hasQuote && !url && source?.layer === "citation" && !unverifiable && <p className="m-0 mt-2 text-sm text-muted">No quote recorded</p>}
        </>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="m-0 mb-2 text-sm font-bold">{title}</h3>
      {children}
    </section>
  );
}

export default function BlockCard({ state, id, sinking, onPull, onRestore, onClose, onApply }: BlockCardProps) {
  const applied = applyOverrides(state.graph).graph;
  const byId = new Map(applied.nodes.map((n) => [n.id, n]));
  const node = byId.get(id);
  if (!node) return null;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const claimText = node.layer === "claim" && node.kind !== "own_data" ? node.text : null;
  // A retracted or missing source stays sunk whatever a passage says, and one that was never matched has
  // no score for a verdict to count towards, so for these there is nothing to ask.
  const canPaste = (e: Edge, src: GraphNode | undefined) =>
    src?.layer === "citation" && !["retracted", "not_found", "unresolved"].includes(src.status ?? "") && e.verdict !== "supported";
  const canReadFullText = (e: Edge, src: GraphNode | undefined) =>
    canPaste(e, src) && !!src?.doi && (!e.verdict || e.verdict === "cant_verify");
  // Any verdict can be disputed, so unlike a pasted passage this is offered on a supported link too.
  const canArgue = (src: GraphNode | undefined) =>
    src?.layer === "citation" && !["retracted", "not_found", "unresolved"].includes(src.status ?? "") && !!src.doi;
  // The claims a grey source backs, for grading a pasted passage against one of them.
  const givenLink = readerLink(state.graph, id);
  const backs = applied.edges
    .filter((e) => e.from === id)
    .map((e) => byId.get(e.to))
    .filter((n): n is GraphNode => n?.layer === "claim" && n.kind !== "own_data" && !!n.text)
    .map((n) => ({ id: n.id, text: n.text! }));
  const result = state.results[id];
  const incoming = applied.edges.filter((e) => e.to === id);
  const above = applied.edges.filter((e) => e.from === id).map((e) => displayName(byId.get(e.to), e.to));
  const pulled = (state.graph.pulled ?? []).includes(id);
  const layer = node.layer;
  const own = (state.graph.overrides ?? []).filter((o) => o.node === id || (o.edge?.includes(id) ?? false));
  // A source is never sunk by another source: its own status says what is wrong with it.
  const showSunk = layer !== "citation" && (result?.state === "wobbling" || result?.state === "fallen");
  const ownUrl = layer === "citation" ? noticeUrl(node) : null;
  // "stable" would read as a clean bill of health, which nobody gave this source.
  const unchecked = result?.state === "stable" && retractionUnchecked(node);
  const unverified = couldNotVerify(state.graph, state.results).has(id);
  const stateWord = unchecked ? "not checked" : unverified ? "couldn't verify" : (result?.state ?? "unknown");

  return (
    <Sheet open onClose={onClose} label="Block details">
      <div className="flex items-start justify-between gap-3">
        <SheetTitle>{displayName(node, id)}</SheetTitle>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
      {state.error && <p role="alert" className="mt-2 text-danger">{state.error}</p>}
      <p className="m-0 mt-3 flex flex-wrap items-center gap-2">
        <Hint text="Weakest-link score from the sources this block rests on, 0 to 1.">
          <Badge tone={STATE_TONE[stateWord] ?? "muted"} tabIndex={0}>{stateWord}</Badge>
        </Hint>
        <span className="text-sm tabular-nums text-muted">score {result?.score == null ? "—" : result.score.toFixed(2)}</span>
      </p>
      {readTogether(state.graph, id, result) && (
        <p role="note" className="m-0 mt-3 rounded-lg border border-dashed border-line bg-stage p-3 text-sm">{READ_TOGETHER}</p>
      )}
      {node.doi && layer === "citation" && <p className="m-0 mt-2 break-all font-mono text-xs text-muted">DOI {node.doi}</p>}

      {showSunk && (
        <Section title={result?.state === "fallen" ? "What sank it" : "What weakens it"}>
          {sinking.length > 0 ? (
            <ul className="m-0 pl-5">
              {sinking.map((s) => (
                <li key={s}>{displayName(byId.get(s), s)}</li>
              ))}
            </ul>
          ) : (
            <p className="m-0">No single source identified</p>
          )}
        </Section>
      )}

      {incoming.length > 0 ? (
        <Section title="Evidence">
          <ul className="card-edges m-0 flex list-none flex-col gap-4 p-0">
            {incoming.map((e) => {
              const src = byId.get(e.from);
              return (
                <li key={`${e.from}->${e.to}`} data-edge={`${e.from}->${e.to}`} className="[overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-center gap-2">
                    {e.verdict ? <Badge tone={VERDICT_TONE[e.verdict]}>{VERDICT_WORDS[e.verdict]}</Badge> : null}
                    <strong>{displayName(src, e.from)}</strong>
                    <span className="text-sm text-muted">({e.role})</span>
                  </div>
                  <EdgeEvidence edge={e} source={src} pasted={passageQuote(state.graph, [e.from, e.to])} fromFullText={fullTextQuote(state.graph, [e.from, e.to])} argued={argueQuote(state.graph, [e.from, e.to])} />
                  <div className="mt-2 flex flex-wrap items-start gap-2">
                    {apiUrl && claimText && canReadFullText(e, src) && <FullTextCheck apiUrl={apiUrl} claim={claimText} doi={src!.doi!} edge={e} onApply={onApply} />}
                    {apiUrl && claimText && canPaste(e, src) && <PassageCheck apiUrl={apiUrl} claim={claimText} edge={e} onApply={onApply} />}
                    {apiUrl && claimText && canArgue(src) && <ArgueBox apiUrl={apiUrl} claim={claimText} doi={src!.doi!} edge={e} onApply={onApply} />}
                    <EdgeOverrides edge={e} source={src} onApply={onApply} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : (
        layer === "citation" && (
          <Section title="Status">
            <p className="m-0">
              {node?.status === "ok" && node.evidence?.notice_check === "unavailable"
                ? "Retraction check unavailable"
                : node?.status
                  ? STATUS_WORDS[node.status]
                  : "Unresolved"}
            </p>
            {isWebPage(node) && (
              <div className="mt-2 text-sm text-muted">
                <p className="m-0">{WEB_NOT_CHECKED}</p>
                <PageLink source={node} />
              </div>
            )}
            {retractionUnchecked(node) && (
              <p className="m-0 mt-2 text-sm text-muted">
                {node.doi
                  ? "The retraction search for this DOI did not get a complete answer."
                  : "This record has no DOI, so retraction notices can't be searched."}{" "}
                It counts as healthy in the score, but that has not been confirmed.
              </p>
            )}
            {node.status === "retracted" ? (
              <RetractedPanel url={ownUrl} />
            ) : (
              ownUrl && (
                <p className="m-0 mt-2">
                  <Notice url={ownUrl} />
                </p>
              )
            )}
          </Section>
        )
      )}

      {layer === "citation" && givenLink && (
        <Section title="Your source link">
          <p className="m-0 break-all">
            <a href={givenLink} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-accent underline">{givenLink}</a>
          </p>
          <p className="m-0 mt-1 text-sm text-muted">Saved so anyone can check the passage. Not verified by Topple.</p>
        </Section>
      )}
      {layer === "citation" && node.status === "unresolved" && apiUrl && backs.length > 0 && !pulled && (
        <Section title="Set its colour from a passage">
          <p className="m-0 mb-2 text-sm text-muted">
            {isWebPage(node)
              ? "Topple hasn't read this page. Paste the part that should back the claim, and Topple will suggest a colour, or removing it. You decide."
              : "This source has no score because it couldn't be matched. Paste a passage from it and Topple will suggest a colour, or removing it. You decide."}
          </p>
          <GreyPassage apiUrl={apiUrl} id={id} claims={backs} onApply={onApply} onPull={onPull} />
        </Section>
      )}
      {layer === "citation" && node.status === "not_found" && (
        <p className="m-0 mt-4 text-sm text-muted">No work was found for this reference. A pasted passage can&apos;t change that, but you can pull it to see the tower without it.</p>
      )}

      {layer === "citation" && !isWebPage(node) && evidenceText(node, "lookup_reason") && (
        <Section title="Why it wasn't recognised">
          <p className="m-0 [overflow-wrap:anywhere]">{evidenceText(node, "lookup_reason")}</p>
        </Section>
      )}
      {layer === "citation" && evidenceText(node, "reference") && (
        <Section title="Reference as printed">
          <p className="m-0 [overflow-wrap:anywhere]">{evidenceText(node, "reference")}</p>
        </Section>
      )}

      <Section title="Holds up">
        {above.length > 0 ? (
          <ul className="m-0 pl-5">
            {above.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        ) : (
          <p className="m-0">Nothing above it</p>
        )}
      </Section>

      <Section title="Changes to this block">
        <OverrideLog overrides={own} nodes={state.graph.nodes} />
      </Section>

      <OverrideMenu key={id} state={state} id={id} onApply={onApply} />

      {layer !== "conclusion" && (
        <div className="mt-5">
          {pulled ? (
            <Button variant="primary" block onClick={() => onRestore(id)}>
              Restore
            </Button>
          ) : (
            <Button variant="primary" block onClick={() => onPull(id)}>
              Pull
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}
