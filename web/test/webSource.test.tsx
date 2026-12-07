import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { applyOverrides, computeStability, sinkingSources, type Graph } from "@topple/core";
import BlockCard from "../components/BlockCard";
import TallyPanel from "../components/TallyPanel";
import { tally } from "../lib/tally";
import { initTower } from "../lib/towerState";
import { greyOps } from "../lib/greyPassage";
import { buildReport } from "../lib/report";
import { webUrl } from "../lib/webSource";

const REF = "Union, A. (2022). About the African Union. https://au.int/en/overview";
const WEB = { status: "unresolved", evidence: { extracted_kind: "web", reference: REF, lookup_reason: "No Crossref title appears in the printed reference" } };
const BOOK = { status: "unresolved", evidence: { extracted_kind: "book", reference: "A book. https://example.org/book" } };
const graph = (...sources: object[]): Graph => ({
  paper: { id: "t" },
  integrity: { status: "clean" },
  nodes: [
    ...sources.map((s, i) => ({ id: `r${i}`, layer: "citation", label: `Source ${i}`, ...s })),
    { id: "c1", layer: "claim", kind: "cited", text: "The union has 55 members." },
    { id: "k1", layer: "conclusion", text: "It should act." },
  ],
  edges: [
    ...sources.map((_, i) => ({ from: `r${i}`, to: "c1", role: "central", verdict: "cant_verify" })),
    { from: "c1", to: "k1", role: "central" },
  ],
  overrides: [],
  pulled: [],
} as unknown as Graph);

function card(g: Graph, id: string) {
  const state = initTower(g);
  render(
    <BlockCard state={state} id={id} sinking={sinkingSources(state.graph, state.results, id)}
      onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={() => {}} />,
  );
}
const panel = (g: Graph) => render(<TallyPanel tally={tally(applyOverrides(g).graph, computeStability(g))} />);

afterEach(() => vi.unstubAllEnvs());

describe("a web page cited as a source", () => {
  test("the link under a claim says web pages aren't checked and opens the page", () => {
    card(graph(WEB), "c1");
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("Topple doesn't check web pages yet, so nothing was read.");
    expect(note).not.toHaveTextContent("couldn't be matched");
    expect(within(note).getByRole("link", { name: "Open the page" })).toHaveAttribute("href", "https://au.int/en/overview");
  });

  test("the source's own panel says the same", () => {
    card(graph(WEB), "r0");
    expect(screen.getByText(/Topple doesn't check web pages yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the page" })).toHaveAttribute("href", "https://au.int/en/overview");
  });

  test("an unfound book with a link is not called a web page", () => {
    card(graph(BOOK), "c1");
    expect(screen.getByRole("note")).toHaveTextContent("couldn't be matched in the registries");
    expect(screen.queryByRole("link", { name: "Open the page" })).toBeNull();
  });

  test.each([
    ["See https://example.org/a_(b).", "https://example.org/a_(b)"],
    ["(at www.example.org/page).", "https://www.example.org/page"],
    ["No address here", null],
    ["javascript:alert(1)", null],
  ])("reads the address from %s", (reference, url) => {
    const node = graph({ status: "unresolved", evidence: { extracted_kind: "web", reference } }).nodes[0];
    expect(webUrl(node)).toBe(url);
  });
});

describe("a source that was never matched", () => {
  test("offers neither a passage check nor a verdict change, which could not count", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const user = userEvent.setup();
    card(graph(BOOK), "c1");
    expect(screen.queryByRole("button", { name: "Check a passage" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /Edit link/ }));
    expect(screen.queryByRole("menuitem", { name: "Supported" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Delete link" })).toBeInTheDocument();
  });

  test("a found source still offers both", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const user = userEvent.setup();
    card(graph({ status: "ok" }), "c1");
    expect(screen.getByRole("button", { name: "Check a passage" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Edit link/ }));
    expect(screen.getByRole("menuitem", { name: "Supported" })).toBeInTheDocument();
  });
});

describe("when nothing could be checked", () => {
  const WHY = /web pages, which Topple doesn't check yet/;

  test("says every source is a web page", () => {
    panel(graph(WEB, WEB));
    expect(screen.getByText("Nothing could be checked")).toBeInTheDocument();
    expect(screen.getByText("Both sources are web pages, which Topple doesn't check yet. It looks sources up in research databases.")).toBeInTheDocument();
  });

  test("counts them when only some are", () => {
    panel(graph(WEB, BOOK, BOOK));
    expect(screen.getByText("1 of 3 sources is a web page, which Topple doesn't check yet. It looks sources up in research databases.")).toBeInTheDocument();
  });

  test("says nothing about web pages when something was checked", () => {
    panel(graph(WEB, { status: "ok" }));
    expect(screen.queryByText(WHY)).toBeNull();
    expect(screen.queryByText(/web page/)).toBeNull();
  });
});

describe("checking a web page by pasting from it", () => {
  test("the page's card offers a passage check and says Topple hasn't read the page", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const user = userEvent.setup();
    card(graph(WEB), "r0");
    expect(screen.getByText(/Topple hasn't read this page\. Paste the part that should back the claim/)).toBeInTheDocument();
    expect(screen.queryByText(/couldn't be matched/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Check a passage" }));
    expect(screen.getByRole("textbox", { name: "Paste a passage from this source" })).toBeInTheDocument();
    expect(screen.getByText(/can't confirm the text comes from this source/)).toBeInTheDocument();
  });

  test("another unmatched source keeps its own wording", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    card(graph(BOOK), "r0");
    expect(screen.getByText(/no score because it couldn't be matched/)).toBeInTheDocument();
    expect(screen.queryByText(/hasn't read this page/)).toBeNull();
  });

  test("the report names the reader's paste, and no longer says the link was unchecked", () => {
    const g = graph(WEB);
    g.overrides = greyOps("r0", "c1", "green", { verdict: "supported", quote: "It has 55 member states.", reason: "" });
    const link = buildReport(g, computeStability(g)).claims[0].links[0];
    expect(link.origin).toBe("a passage pasted by the reader");
    expect(link.quote).toBe("It has 55 member states.");
    expect(link.why).toBeNull();
    expect(computeStability(g).c1.state).toBe("stable");
  });
});
