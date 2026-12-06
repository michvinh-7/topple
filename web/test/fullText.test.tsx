import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { applyOverrides, sinkingSources, type Graph, type Override } from "@topple/core";
import BlockCard from "../components/BlockCard";
import { fullTextOverride, fullTextQuote, passageQuote } from "../lib/passage";
import { initTower } from "../lib/towerState";

const NOTHING = "The abstract says nothing about survival.";
const graph = (evidence: object | undefined = { reason: NOTHING }, source: object = { status: "ok", doi: "10.1000/zhang" }): Graph => ({
  paper: { id: "t" },
  integrity: { status: "clean" },
  nodes: [
    { id: "r1", layer: "citation", label: "Zhang 2019", ...source },
    { id: "c1", layer: "claim", kind: "cited", text: "Five year survival is about 15%." },
  ],
  edges: [{ from: "r1", to: "c1", role: "context", verdict: "cant_verify", ...(evidence ? { evidence } : {}) }],
  overrides: [],
  pulled: [],
} as unknown as Graph);

const QUOTE = "The 5-year survival rate for NSCLC is only 15%.";
const FOUND = { verdict: "supported", quote: QUOTE, reason: "Stated.", section: "Introduction", url: "https://europepmc.org/article/PMC/PMC1" };
const answer = (body: object, status = 200) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));

function renderCard(g: Graph = graph()) {
  const onApply = vi.fn();
  const state = initTower(g);
  render(
    <BlockCard state={state} id="c1" sinking={sinkingSources(state.graph, state.results, "c1")}
      onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={onApply} />,
  );
  return { onApply };
}
const note = () => screen.getByRole("note");
const button = () => screen.queryByRole("button", { name: "Check the full text" });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("why a link couldn't be verified", () => {
  test("says the abstract was read, gives the reason and links to the source", () => {
    renderCard();
    expect(note()).toHaveTextContent("Only the abstract was read, and it doesn't settle this claim.");
    expect(note()).toHaveTextContent(NOTHING);
    expect(note()).not.toHaveTextContent(/paywall|No text we can read/);
    expect(within(note()).getByRole("link", { name: "Open the source" })).toHaveAttribute("href", "https://doi.org/10.1000/zhang");
  });

  test.each([
    [{ reason: "No abstract or open text available" }, "Topple found no abstract for this source, so nothing was read."],
    [{ reason: "Not graded: daily budget reached" }, "Not graded: daily budget reached"],
    [{ reason: "Quote not found in source" }, "wasn't found word for word in the abstract"],
    [{ reason: "Only the abstract was read. It gives a different figure, which may measure something else: 22%." }, "It gives a different figure"],
  ])("%o", (evidence, words) => {
    renderCard(graph(evidence));
    expect(note()).toHaveTextContent(words);
    expect(note()).not.toHaveTextContent("doesn't settle this claim");
  });

  test("a source nobody could match was never read, and has no link", () => {
    renderCard(graph(undefined, { status: "unresolved" }));
    expect(note()).toHaveTextContent("couldn't be matched in the registries, so nothing was read");
    expect(within(note()).queryByRole("link")).toBeNull();
  });
});

describe("checking the full text", () => {
  test("is offered only where there is a DOI to look up and a pipeline to ask", () => {
    renderCard();
    expect(button()).toBeNull(); // no pipeline configured
  });

  test("is not offered for a source without a DOI", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    renderCard(graph({ reason: NOTHING }, { status: "ok" }));
    expect(button()).toBeNull();
  });

  test("shows the quote, where it was found and a caution, and applies it only on request", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api/");
    const fetchMock = answer(FOUND);
    vi.stubGlobal("fetch", fetchMock);
    const { onApply } = renderCard();
    await userEvent.click(button()!);
    const status = await screen.findByRole("status");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api/sources/fulltext");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toEqual({ claim: "Five year survival is about 15%.", doi: "10.1000/zhang" });
    expect(status).toHaveTextContent(QUOTE);
    expect(status).toHaveTextContent("Found under “Introduction”.");
    expect(status).toHaveTextContent("not a study it repeats");
    expect(within(status).getByRole("link", { name: "Read the article" })).toHaveAttribute("href", FOUND.url);
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Use this verdict" }));
    expect(onApply).toHaveBeenCalledWith([fullTextOverride(["r1", "c1"], "supported", QUOTE)]);
  });

  test("shows that the article is being fetched until the answer arrives", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    let arrive!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => (arrive = r))));
    renderCard();
    await userEvent.click(button()!);
    const waiting = screen.getByRole("status");
    expect(waiting).toHaveTextContent("Fetching the full text…");
    expect(waiting).toHaveTextContent("Europe PMC");
    expect(waiting).toHaveTextContent("up to a minute");
    expect(waiting.querySelector("[data-spinner]")).toHaveClass("animate-spin", "motion-reduce:animate-none");
    expect(screen.getByRole("button", { name: "Fetching…" })).toBeDisabled();
    arrive(new Response(JSON.stringify(FOUND)));
    expect(await screen.findByRole("button", { name: "Use this verdict" })).toBeInTheDocument();
    expect(screen.queryByText("Fetching the full text…")).toBeNull();
  });

  test("the loading status goes away when the fetch fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    vi.stubGlobal("fetch", answer({ detail: "Europe PMC couldn't be reached" }, 502));
    renderCard();
    await userEvent.click(button()!);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't be reached");
    expect(screen.queryByRole("status")).toBeNull();
    expect(button()).toBeEnabled();
  });

  test("a can't-verify answer has nothing to apply", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    vi.stubGlobal("fetch", answer({ verdict: "cant_verify", quote: null, reason: "Not there.", section: null, url: FOUND.url }));
    renderCard();
    await userEvent.click(button()!);
    expect(await screen.findByRole("status")).toHaveTextContent("Not there.");
    expect(screen.queryByRole("button", { name: "Use this verdict" })).toBeNull();
  });

  test("says so when there is no open full text", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    vi.stubGlobal("fetch", answer({ detail: "Europe PMC has no open full text for this source. You can paste a passage." }, 404));
    renderCard();
    await userEvent.click(button()!);
    expect(await screen.findByRole("alert")).toHaveTextContent("no open full text");
  });

  test("an applied quote is labelled as coming from the full text, not from the reader", () => {
    const op: Override = fullTextOverride(["r1", "c1"], "supported", QUOTE);
    const g = { ...graph(), overrides: [op] };
    expect(applyOverrides(g).graph.edges[0].verdict).toBe("supported");
    expect(fullTextQuote(g, ["r1", "c1"])).toBe(QUOTE);
    expect(passageQuote(g, ["r1", "c1"])).toBeNull();
    renderCard(g);
    expect(screen.getByText(`“${QUOTE}”`)).toBeInTheDocument();
    expect(screen.getByText(/From the article's open full text/)).toBeInTheDocument();
  });
});
