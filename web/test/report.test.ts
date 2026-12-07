import { describe, expect, test } from "vitest";
import { applyOverrides, computeStability, type Graph } from "@topple/core";
import { buildReport, mdSafe, reportFileName, reportMarkdown } from "../lib/report";
import { passageOverride } from "../lib/passage";
import { demo } from "./fixtures";

const NOW = new Date("2026-12-06T12:00:00Z");
const graph = (): Graph => ({
  paper: { id: "p", title: "Does tea help? #1", doi: "10.1000/tea" },
  integrity: { status: "clean" },
  model: "claude-sonnet-5-5",
  nodes: [
    { id: "r1", layer: "citation", label: "Lee 2020", status: "ok", doi: "10.1000/lee" },
    { id: "r2", layer: "citation", label: "Old 1999", status: "retracted", evidence: { notice_url: "https://example.org/notice" } },
    { id: "r3", layer: "citation", label: "Web 2022", status: "unresolved", evidence: { extracted_kind: "web", reference: "Web. https://example.org/page." } },
    { id: "c1", layer: "claim", kind: "cited", text: "Tea lowers *risk*.", page: 2 },
    { id: "c2", layer: "claim", kind: "cited", text: "Tea is old." },
    { id: "c3", layer: "claim", kind: "own_data", text: "We saw 12 cases." },
    { id: "k1", layer: "conclusion", text: "Drink tea." },
  ],
  edges: [
    { from: "r1", to: "c1", role: "central", verdict: "supported", evidence: { quote: "Tea cut risk by 10%." } },
    { from: "r2", to: "c2", role: "central", verdict: "supported", evidence: { quote: "Tea is old." } },
    { from: "r3", to: "c2", role: "context", verdict: "cant_verify" },
    { from: "c1", to: "k1", role: "central" },
    { from: "c2", to: "k1", role: "context" },
    { from: "c3", to: "k1", role: "central" },
  ],
  overrides: [],
  pulled: [],
} as unknown as Graph);
const report = (g: Graph) => buildReport(g, computeStability(g), NOW);

describe("the report", () => {
  test("names the paper, the date and the model", () => {
    const r = report(graph());
    expect(r).toMatchObject({ title: "Does tea help? #1", doi: "10.1000/tea", model: "claude-sonnet-5-5", exportedOn: "2026-12-06", whatIf: null });
  });

  test("lists every conclusion, claim and source, including what holds and what wobbles", () => {
    const r = report(graph());
    expect(r.conclusions.map((c) => [c.text, c.state])).toEqual([["Drink tea.", "Wobbling"]]);
    expect(r.claims.map((c) => [c.text, c.state])).toEqual([["Tea is old.", "Fallen"], ["Tea lowers *risk*.", "Holds"], ["We saw 12 cases.", "Holds"]]);
    expect(r.claims[2].ownData).toBe(true);
    expect(r.sources.map((s) => [s.name, s.status])).toEqual([["Old 1999", "Retracted"], ["Web 2022", "Couldn't be looked up"], ["Lee 2020", "Found, no notices"]]);
  });

  test("gives each claim its sources, verdicts and quotes, and says why a link couldn't be verified", () => {
    const [c2, c1] = report(graph()).claims;
    expect(c1.links).toEqual([expect.objectContaining({ source: "Lee 2020", verdict: "Supported", quote: "Tea cut risk by 10%.", why: null })]);
    expect(c2.links[1]).toMatchObject({ source: "Web 2022", verdict: "Can't verify", quote: null, why: "A web page, which Topple doesn't check." });
    expect(c2.links[0].noticeUrl).toBe("https://example.org/notice");
  });

  test("a pulled source is labelled a what-if, with what it did", () => {
    const g = graph();
    g.pulled = ["r1"];
    const r = report(g);
    expect(r.whatIf?.pulled).toEqual(["Lee 2020"]);
    expect(r.whatIf?.effect).toContain("Tea lowers *risk*.");
    expect(r.claims.find((c) => c.text === "Tea lowers *risk*.")!.state).toBe("Fallen");
    expect(reportMarkdown(r)).toContain("What-if: this is not the paper as checked");
  });

  test("a verdict from a pasted passage is marked with where the quote came from", () => {
    const g = graph();
    g.overrides = [passageOverride(["r3", "c2"], "supported", "Tea is very old.")];
    const link = report(g).claims.find((c) => c.text === "Tea is old.")!.links[1];
    expect(link).toMatchObject({ quote: "Tea is very old.", origin: "a passage pasted by the reader" });
    expect(report(g).changes).toHaveLength(1);
  });

  test("flags hidden text", () => {
    const g = graph();
    g.integrity = { status: "flagged", hidden_text: [{}, {}] };
    expect(report(g).integrity).toContain("2 hidden items");
  });

  test("works on the demo tower", () => {
    const r = buildReport(demo, computeStability(demo), NOW);
    expect(applyOverrides(demo).graph.nodes.filter((n) => n.layer === "conclusion")).toHaveLength(r.conclusions.length);
  });
});

describe("the Markdown", () => {
  test("has the sections a reader looks for", () => {
    const md = reportMarkdown(report(graph()));
    for (const h of ["# Does tea help? \\#1", "## Summary", "## Conclusions", "## Claims and the sources behind them", "## Sources", "## Changes made to this tower", "## Limits"]) expect(md).toContain(h);
    expect(md).toContain("> “Tea cut risk by 10%.”");
    expect(md).toContain("**Fallen**");
    expect(md).toContain("DOI 10.1000/lee");
  });

  test("paper text can't open a heading, list, link or tag", () => {
    const g = graph();
    g.nodes[3].text = "# Evil\n- item <script>x</script> [a](http://b) | col";
    const md = reportMarkdown(report(g));
    expect(md).not.toMatch(/^# Evil/m);
    expect(md).not.toContain("<script>");
    expect(md).toContain("\\# Evil - item &lt;script&gt;x&lt;/script&gt; \\[a\\]\\(http://b\\) \\| col");
  });

  test("escapes and collapses", () => {
    expect(mdSafe("a  *b*\n_c_")).toBe("a \\*b\\* \\_c\\_");
  });

  test("names the file after the paper", () => {
    expect(reportFileName(report(graph()), "md")).toBe("topple-report-does-tea-help-1.md");
    expect(reportFileName({ ...report(graph()), title: "???" }, "md")).toBe("topple-report-paper.md");
  });
});

test("the lines naming what a block rests on are kept short", () => {
  const g = graph();
  g.nodes[3].text = "Long sentence. ".repeat(20);
  const [k] = report(g).conclusions;
  expect(k.restsOn.every((s) => s.length <= 90)).toBe(true);
});
