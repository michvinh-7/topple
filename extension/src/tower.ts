// The mini tower: a claim's block on top of its source blocks. Pull a source to see whether the
// claim wobbles or falls if that source failed (a pulled block scores 0, as in the web tower: it
// simulates a bad source, it doesn't just remove one). Scores come from @topple/core, the same engine as the web
// tower, so a pull here gives exactly the number the full tower would.
import { computeStability } from "@topple/core/src/stability";
import type { State } from "@topple/core/src/types";

import type { ClaimResult, ClaimVerdict } from "./api";
import { EDGE_LABEL, pct, sourcesOf, STATUS_LABEL, VERDICT_LABEL, type SourceView } from "./render";

/** Same mapping as the server's claims.VERDICT_BY_STATE. */
export function verdictFor(state: State): ClaimVerdict {
  if (state === "stable") return "supported";
  if (state === "wobbling") return "shaky";
  if (state === "fallen") return "unsupported";
  return "unverified";
}

export interface BlockView {
  id: string;
  label: string;
  state: State;
  score: number | null;
  pulled: boolean;
  origin?: "named" | "found";
  role?: "central" | "context";
}

/** What a source block shows: what the source does for this claim, never the source's own health score
 * (a sound paper that settles nothing used to read "100%"). */
export interface Says {
  says: string;
  look: State;
  about: string;
}

const BY_VERDICT: Record<string, [string, State]> = {
  supported: ["supports", "stable"],
  partly: ["partly", "wobbling"],
  contradicted: ["contradicts", "fallen"],
  cant_verify: ["unclear", "unscored"],
};

// A problem with the paper itself matters more than what its abstract says.
const BY_STATUS: Record<string, [string, State] | undefined> = {
  retracted: ["retracted", "fallen"],
  not_found: ["not found", "fallen"],
  unresolved: ["not looked up", "unscored"],
  concern: ["concern", "wobbling"],
};

function saysOf(s: SourceView): Says {
  const verdict = s.edge.verdict ?? "cant_verify";
  // A correction only replaces "supports": it must not hide a weaker or opposing grade.
  const corrected = s.node.status === "corrected" && verdict === "supported";
  const bad = corrected ? (["corrected", "wobbling"] as [string, State]) : BY_STATUS[s.node.status ?? ""];
  const [says, look] = bad ?? BY_VERDICT[verdict];
  return { says, look, about: bad ? STATUS_LABEL[s.node.status!] : EDGE_LABEL[verdict] };
}

export interface TowerView {
  claim: BlockView & { verdict: ClaimVerdict };
  sources: (BlockView & Says)[];
  /** One sentence on what the pulls did, or null with nothing pulled. */
  whatIf: string | null;
}

export function towerView(claim: ClaimResult, pulled: ReadonlySet<string>): TowerView {
  const sources = sourcesOf(claim);
  const ids = new Set(sources.map((s) => s.node.id));
  const live = [...pulled].filter((id) => ids.has(id));
  const res = computeStability({ ...claim.graph, overrides: claim.graph.overrides ?? [], pulled: live });
  const top = res[claim.id];
  const verdict = verdictFor(top.state);
  const names = sources.filter((s) => pulled.has(s.node.id)).map((s) => s.node.label || s.node.id);
  const whatIf = names.length === 0 ? null
    : verdict === claim.verdict
      ? `If ${list(names)} ${fell(names)}, this claim would still be ${VERDICT_LABEL[verdict].toLowerCase()}.`
      : `If ${list(names)} ${fell(names)}, this claim would go from ${VERDICT_LABEL[claim.verdict].toLowerCase()} to ${VERDICT_LABEL[verdict].toLowerCase()}.`;
  return {
    claim: { id: claim.id, label: claim.text, state: top.state, score: top.score, pulled: false, verdict },
    sources: sources.map((s) => ({
      id: s.node.id, label: s.node.label || s.node.id, state: res[s.node.id].state, score: res[s.node.id].score,
      pulled: pulled.has(s.node.id), origin: s.origin, role: s.edge.role, ...saysOf(s),
    })),
    whatIf,
  };
}

const fell = (names: string[]) => (names.length === 1 ? "fell" : "all fell");

function list(names: string[]): string {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}


/**
 * Render the tower into `host` (replacing its contents). `onToggle(id)` pulls or restores a
 * source; the caller updates its pulled set and calls this again. `previous` is the claim's
 * state before this render, so a change can animate (wobble or fall).
 */
export function renderTower(
  host: HTMLElement, claim: ClaimResult, pulled: ReadonlySet<string>, onToggle: (id: string) => void,
  previous?: State,
): TowerView {
  const doc = host.ownerDocument;
  const view = towerView(claim, pulled);
  const div = (cls: string, text?: string) => {
    const d = doc.createElement("div");
    d.className = cls;
    if (text !== undefined) d.textContent = text;
    return d;
  };

  const top = div(`block claim-block state-${view.claim.state}`);
  if (previous && previous !== view.claim.state) {
    top.classList.add(view.claim.state === "fallen" ? "falling" : "wobble");
  }
  top.append(div("block-label", "This claim"), div("block-score", pct(view.claim.score)));
  top.title = `This claim: ${VERDICT_LABEL[view.claim.verdict].toLowerCase()} (${pct(view.claim.score)})`;

  const row = div("source-row");
  for (const s of view.sources) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = `block source-block state-${s.look}${s.pulled ? " pulled" : ""} role-${s.role}`;
    b.dataset.sourceId = s.id;
    b.setAttribute("aria-pressed", String(s.pulled));
    b.title = `${s.pulled ? "Put back" : "Pull out"} ${s.label}. ${s.about} (${s.role === "central" ? "the claim rests on it" : "background evidence"})`;
    b.append(div("block-label", s.label), div("block-score", s.pulled ? "pulled" : s.says));
    b.addEventListener("click", () => onToggle(s.id));
    row.append(b);
  }

  // The tower stands on a base slab; the what-if line sits under it, outside the stage.
  const stage = div("tower");
  stage.append(top);
  if (view.sources.length > 0) stage.append(row);
  else stage.append(div("tower-empty", "No sources to pull."));
  const base = div("tower-base");
  base.setAttribute("aria-hidden", "true");
  stage.append(base);
  const changed = view.whatIf !== null && view.claim.verdict !== claim.verdict;
  const whatIf = div(`what-if${changed ? " changed" : ""}`,
    view.whatIf ?? (view.sources.length > 0 ? "Pull out a source to see what happens if it fails." : ""));
  whatIf.setAttribute("aria-live", "polite");
  host.replaceChildren(stage, whatIf);
  return view;
}
