// The results of a check as plain text to paste into a review, a draft, an email or a note.
import type { CheckResponse } from "./api";
import { citationNote, doiHref, numbersNote, pct, sourcesOf, STATUS_LABEL, summary, VERDICT_LABEL } from "./render";

const EDGE_WORDS: Record<string, string> = {
  supported: "Supports the claim.",
  partly: "Partly supports it.",
  contradicted: "Contradicts it.",
  cant_verify: "Doesn't settle it.",
};

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

const dated = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function resultsText(result: CheckResponse, now: Date = new Date()): string {
  const out = [`Topple Live check, ${dated(now)}`, summary(result.claims), ""];
  result.claims.forEach((claim, i) => {
    out.push(`${i + 1}. ${VERDICT_LABEL[claim.verdict]} (${pct(claim.score)}): ${oneLine(claim.text)}`);
    const unlooked = citationNote(claim);
    if (unlooked) out.push(`   ${unlooked}`);
    const figures = numbersNote(claim);
    if (figures) out.push(`   ${figures}`);
    for (const s of sourcesOf(claim)) {
      const name = oneLine(s.node.label || s.node.doi || s.node.id);
      const where = s.origin === "named" ? "cited in your text" : "found by Topple";
      const verdict = EDGE_WORDS[s.edge.verdict ?? "cant_verify"];
      const status = s.node.status && STATUS_LABEL[s.node.status];
      // A missing or retracted source is the story; "doesn't settle it" beside it only confuses.
      const failed = s.node.status === "not_found" || s.node.status === "retracted";
      const said = failed && (s.edge.verdict ?? "cant_verify") === "cant_verify" ? status : status ? `${status}. ${verdict}` : verdict;
      out.push(`   - ${name} (${where}): ${said}`);
      const ev = s.edge.evidence ?? {};
      if (typeof ev.quote === "string" && ev.quote) out.push(`     “${oneLine(ev.quote)}”`);
      const href = doiHref(s.node.doi);
      if (href) out.push(`     ${href}`);
    }
    out.push("");
  });
  out.push("Topple shows what the evidence supports, not whether a claim is true. Each claim is checked against the abstracts of the papers it cites or that Topple finds.");
  return out.join("\n") + "\n";
}
