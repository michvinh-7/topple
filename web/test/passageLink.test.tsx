import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { computeStability, sinkingSources, type Graph } from "@topple/core";
import BlockCard from "../components/BlockCard";
import { buildAdjustRequest } from "../lib/adjust";
import { describeOverride } from "../components/OverrideLog";
import { greyOps, linkFrom, readerLink } from "../lib/greyPassage";
import { buildReport, reportMarkdown } from "../lib/report";
import { initTower } from "../lib/towerState";

const URL_ = "https://pmc.ncbi.nlm.nih.gov/articles/PMC7598357/";
const QUOTE = "In our trial, tutoring raised exam scores.";
const RESULT = { verdict: "supported" as const, quote: QUOTE, reason: null };
const graph: Graph = {
  paper: { id: "t", title: "A paper" },
  integrity: { status: "clean" },
  nodes: [
    { id: "g1", layer: "citation", status: "unresolved", label: "Grey 2020" },
    { id: "c1", layer: "claim", kind: "cited", text: "Tutoring improves exam scores." },
    { id: "k1", layer: "conclusion", text: "Support helps students." },
  ],
  edges: [
    { from: "g1", to: "c1", role: "central", verdict: "cant_verify" },
    { from: "c1", to: "k1", role: "central" },
  ],
  overrides: [],
  pulled: [],
};
const withLink = (link: string | null = URL_): Graph => ({ ...graph, overrides: greyOps("g1", "c1", "green", RESULT, link) });

function card(g: Graph) {
  const onApply = vi.fn();
  const state = initTower(g);
  render(<BlockCard state={state} id="g1" sinking={sinkingSources(state.graph, state.results, "g1")}
    onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={onApply} />);
  return onApply;
}
const answer = () => vi.fn(async (_u: string, _i?: RequestInit) => new Response(JSON.stringify(RESULT), { status: 200 }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("what counts as a link", () => {
  test.each([
    [`  ${URL_}  `, URL_],
    ["http://example.org", "http://example.org/"],
    ["javascript:alert(1)", null],
    ["data:text/html,x", null],
    ["example.org/page", null],
    ["https://a b.org", null],
    [`https://example.org/${"a".repeat(600)}`, null],
    ["", null],
  ])("%s", (input, url) => expect(linkFrom(input)).toBe(url));
});

describe("a link saved with the reader's choice", () => {
  test("is read back from the pin, shown in the log, and changes no score", () => {
    expect(readerLink(withLink(), "g1")).toBe(URL_);
    expect(readerLink(withLink(null), "g1")).toBeNull();
    expect(describeOverride(withLink().overrides![1])).toContain(`Source link added by reader (not verified): ${URL_}`);
    expect(computeStability(withLink())).toEqual(computeStability(withLink(null)));
  });

  test("is not read from a quoted passage that merely mentions one", () => {
    const g: Graph = { ...graph, overrides: greyOps("g1", "c1", "green", { ...RESULT, quote: `Source link added by reader (not verified): ${URL_}` }, null) };
    expect(readerLink(g, "g1")).toBeNull();
  });

  test("a later pin without a link replaces it", () => {
    const g = withLink();
    g.overrides = [...g.overrides!, { op: "pin", by: "user", node: "g1", value: 0.5, reason: "mine" }];
    expect(readerLink(g, "g1")).toBeNull();
  });

  test("shows on the source's card with the whole address and says it isn't verified", () => {
    card(withLink());
    expect(screen.getByText("Your source link")).toBeInTheDocument();
    expect(screen.getByText("Saved so anyone can check the passage. Not verified by Topple.")).toBeInTheDocument();
    const a = screen.getByRole("link", { name: URL_ });
    expect(a).toHaveAttribute("href", URL_);
    expect(a).toHaveAttribute("rel", "noopener noreferrer nofollow");
  });

  test("is left out of what the Adjust box sends to the model", () => {
    const g = withLink();
    const sent = JSON.stringify(buildAdjustRequest(g, "make it stricter"));
    expect(sent).not.toContain("PMC7598357");
    expect(sent).toContain(QUOTE);
    expect(readerLink(g, "g1")).toBe(URL_); // the tower itself keeps it
  });

  test("goes into the exported report beside the source", () => {
    const g = withLink();
    const report = buildReport(g, computeStability(g));
    expect(report.sources[0].readerLink).toBe(URL_);
    expect(reportMarkdown(report)).toContain("Source link added by reader \\(not verified\\)");
  });
});

describe("the link box", () => {
  async function open() {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const fetch = answer();
    vi.stubGlobal("fetch", fetch);
    const onApply = card(graph);
    await userEvent.click(screen.getByRole("button", { name: "Check a passage" }));
    await userEvent.type(screen.getByRole("textbox", { name: /passage from this source/i }), QUOTE);
    return { fetch, onApply };
  }
  const box = () => screen.getByRole("textbox", { name: "Link to the page (optional)" });

  test("saves the link with the choice and never sends it to be graded", async () => {
    const { fetch, onApply } = await open();
    await userEvent.type(box(), URL_);
    await userEvent.click(screen.getByRole("button", { name: "Check" }));
    await screen.findByText("What should the tower do with this source?");
    expect(String(fetch.mock.calls[0][1]!.body)).not.toContain("PMC7598357");
    await userEvent.click(screen.getByRole("button", { name: /Turn it green/ }));
    expect(onApply.mock.calls[0][0][1].reason).toContain(URL_);
  });

  test("is optional", async () => {
    await open();
    expect(screen.getByRole("button", { name: "Check" })).toBeEnabled();
  });

  test("says so and waits when it isn't a web address", async () => {
    await open();
    await userEvent.type(box(), "javascript:alert(1)");
    expect(screen.getByText("Use a web address that starts with http:// or https://.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
  });
});
