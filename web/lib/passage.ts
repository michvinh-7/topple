import type { Graph, Override, Verdict } from "@topple/core";
import { loadSettings, settingsHeaders } from "./settings";
import { failure } from "./source";

// The pipeline's report (core/topple_core/report.py) matches this opening too.
const OPEN = "From a passage you pasted: “";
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

export function passageOverride(edge: [string, string], verdict: Verdict, quote: string): Override {
  return { op: "set_verdict", by: "claude", edge, verdict, reason: `${OPEN}${quote}${CLOSE}` };
}

/** The reader's quote behind a link's current verdict, or null if its verdict didn't come from a pasted passage. */
export function passageQuote(graph: Graph, edge: [string, string]): string | null {
  const last = (graph.overrides ?? []).findLast((o) => o.op === "set_verdict" && o.edge?.[0] === edge[0] && o.edge[1] === edge[1]);
  const reason = last?.by === "claude" ? (last.reason ?? "") : "";
  return reason.startsWith(OPEN) && reason.endsWith(CLOSE) ? reason.slice(OPEN.length, -CLOSE.length) : null;
}
