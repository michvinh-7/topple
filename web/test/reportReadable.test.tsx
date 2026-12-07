import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { computeStability, type Graph } from "@topple/core";
import ReportSheet from "../components/ReportSheet";
import { buildReport, reportMarkdown } from "../lib/report";

const NOW = new Date("2026-12-07T12:00:00Z");
const graph = (): Graph => ({
  paper: { id: "p", title: "Tea" },
  integrity: { status: "clean" },
  nodes: [
    { id: "r1", layer: "citation", label: "Lee 2020", status: "ok", doi: "10.1/lee" },
    { id: "r2", layer: "citation", label: "Old 1999", status: "retracted", doi: "10.1/old", evidence: { notice_url: "https://example.org/notice" } },
    { id: "r4", layer: "citation", label: "Old 1999", status: "retracted", doi: "10.1/old" },
    { id: "r3", layer: "citation", label: "Fix 2001", status: "corrected", doi: "10.1/fix" },
    { id: "c1", layer: "claim", kind: "cited", text: "Tea is nice.", page: 1 },
    { id: "c2", layer: "claim", kind: "cited", text: "Tea lowers risk.", page: 3 },
    { id: "c3", layer: "claim", kind: "own_data", text: "We saw 12 cases." },
    { id: "k1", layer: "conclusion", text: "Drink tea." },
  ],
  edges: [
    { from: "r1", to: "c1", role: "context", verdict: "partly", evidence: { quote: "Role unknown.", reason: "It shows a difference, not a benefit." } },
    { from: "r2", to: "c2", role: "central", verdict: "supported", evidence: { quote: "Risk fell." } },
    { from: "r4", to: "c1", role: "context", verdict: "supported", evidence: { quote: "Nice." } },
    { from: "r3", to: "c1", role: "context", verdict: "supported", evidence: { quote: "Nice." } },
    { from: "c1", to: "k1", role: "context" },
    { from: "c2", to: "k1", role: "central" },
    { from: "c3", to: "k1", role: "central" },
  ],
  overrides: [],
  pulled: [],
} as unknown as Graph);
const report = (g: Graph = graph()) => buildReport(g, computeStability(g), NOW);

describe("page one says what's wrong and why", () => {
  test("names the conclusions at risk, the retracted source and the claim that depends on it", () => {
    const h = report().headline!;
    expect(h.title).toBe("The only conclusion is at risk.");
    expect(h.why).toEqual([{ text: "Old 1999 has been retracted. It appears 2 times among the sources.", claims: ["Tea lowers risk."], noticeUrl: "https://example.org/notice" }]);
  });

  test("lists the fallen claims to check first", () => {
    expect(report().headline!.checkFirst).toEqual([{ text: "Tea lowers risk.", page: 3 }]);
  });

  test("never gives an all-clear when nothing could be looked up", () => {
    const g = graph();
    for (const n of g.nodes) if (n.layer === "citation") n.status = "unresolved";
    expect(report(g).headline!.title).toBe("Nothing could be checked.");
  });

  test("says so plainly when no conclusion is marked", () => {
    const g = graph();
    for (const n of g.nodes) if (n.layer === "citation") n.status = "ok";
    const h = report(g).headline!;
    expect(h.title).toBe("No conclusion was marked at risk.");
    expect(h.why).toEqual([]);
  });
});

describe("each claim's sources", () => {
  test("carry the source's warning and the role in plain words", () => {
    const c2 = report().claims.find((c) => c.text === "Tea lowers risk.")!;
    expect(c2.links[0]).toMatchObject({ source: "Old 1999", flag: "Retracted", role: "main support" });
  });

  test("give the grader's reason when the verdict is less than supported", () => {
    const c1 = report().claims.find((c) => c.text === "Tea is nice.")!;
    expect(c1.links[0]).toMatchObject({ role: "background", reason: "It shows a difference, not a benefit." });
    expect(c1.links[1].reason).toBeNull();
  });

  test("drop the reason once the reader has changed the verdict", () => {
    const g = graph();
    g.overrides = [{ op: "set_verdict", by: "user", edge: ["r1", "c1"], verdict: "contradicted", reason: "mine" }];
    expect(report(g).claims.find((c) => c.text === "Tea is nice.")!.links[0].reason).toBeNull();
  });
});

describe("the order and wording", () => {
  test("puts fallen claims and flagged sources first", () => {
    const r = report();
    expect(r.claims[0].text).toBe("Tea lowers risk.");
    expect(r.claims.at(-1)!.text).toBe("We saw 12 cases.");
    expect(r.sources.map((s) => s.status)).toEqual(["Retracted", "Retracted", "Corrected", "Found, no notices"]);
  });

  test("shows no decimal scores, and doesn't call the paper's own results tested", () => {
    const g = graph();
    render(<ReportSheet report={report(g)} graph={g} results={computeStability(g)} />);
    const sheet = document.getElementById("report-sheet")!;
    expect(sheet.textContent).not.toMatch(/score \d/);
    expect(sheet.textContent).toContain("The paper's own results, not tested");
    expect(sheet.textContent).toContain("Supports conclusion 1");
    expect(sheet.textContent).toContain("RETRACTED");
    expect(sheet.textContent).toContain("Why: It shows a difference, not a benefit.");
    const first = screen.getByRole("region", { name: "What to know first", hidden: true });
    expect(within(first).getByText("The only conclusion is at risk.")).toBeInTheDocument();
  });

  test("says the same in Markdown", () => {
    const md = reportMarkdown(report());
    expect(md).toContain("The only conclusion is at risk.");
    expect(md).toContain("RETRACTED");
    expect(md).toContain("Why: It shows a difference, not a benefit.");
    expect(md).not.toMatch(/score \d/);
  });
});
