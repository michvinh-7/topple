import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { applyOverrides, sinkingSources, type Graph } from "@topple/core";
import BlockCard from "../components/BlockCard";
import { argueOverride, argueQuote } from "../lib/passage";
import { initTower } from "../lib/towerState";
import { buildReport } from "../lib/report";

const QUOTE = "In our trial, the treatment raised exam scores in adults.";
const graph = (verdict: string = "cant_verify", source: object = { status: "ok", doi: "10.1000/zhang" }): Graph => ({
  paper: { id: "t" },
  integrity: { status: "clean" },
  nodes: [
    { id: "r1", layer: "citation", label: "Zhang 2019", ...source },
    { id: "c1", layer: "claim", kind: "cited", text: "The treatment raises exam scores." },
  ],
  edges: [{ from: "r1", to: "c1", role: "central", verdict, evidence: { reason: "The abstract says nothing about scores." } }],
  overrides: [],
  pulled: [],
} as unknown as Graph);

const FOUND = { verdict: "supported", quote: QUOTE, reply: "You're right. The abstract states it directly." };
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
const open = () => screen.queryByRole("button", { name: "Argue this" });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("where arguing is offered", () => {
  test("only with a pipeline to ask", () => {
    renderCard();
    expect(open()).toBeNull();
  });

  test.each([["cant_verify"], ["partly"], ["supported"], ["contradicted"]])("on a %s link, because any verdict can be disputed", (verdict) => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    renderCard(graph(verdict));
    expect(open()).toBeInTheDocument();
  });

  test.each([
    ["without a DOI to look up", { status: "ok" }],
    ["on a retracted source, which stays sunk whatever is said", { status: "retracted", doi: "10.1/x" }],
    ["on a source nobody could match", { status: "unresolved", doi: "10.1/x" }],
  ])("not offered %s", (_why, source) => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    renderCard(graph("cant_verify", source));
    expect(open()).toBeNull();
  });
});

describe("making the argument", () => {
  test("cannot be sent empty", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    renderCard();
    await userEvent.click(open()!);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/what you think this source says/i), "It says so in the abstract.");
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  test("sends the claim, DOI, the argument and the current verdict, then shows the reply and quote", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api/");
    const fetchMock = answer(FOUND);
    vi.stubGlobal("fetch", fetchMock);
    const { onApply } = renderCard();
    await userEvent.click(open()!);
    await userEvent.type(screen.getByLabelText(/what you think this source says/i), "The abstract says the treatment raised scores.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    const reply = await screen.findByRole("status");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api/claims/argue");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toEqual({
      claim: "The treatment raises exam scores.", doi: "10.1000/zhang",
      argument: "The abstract says the treatment raised scores.", current: "cant_verify",
    });
    expect(reply).toHaveTextContent("You're right. The abstract states it directly.");
    expect(reply).toHaveTextContent(QUOTE);
    expect(reply).toHaveTextContent("Check the quote against the source");
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Use this verdict" }));
    expect(onApply).toHaveBeenCalledWith([argueOverride(["r1", "c1"], "supported", QUOTE)]);
  });

  test("a reply that holds the line has no verdict to apply", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    vi.stubGlobal("fetch", answer({ verdict: "cant_verify", quote: null, reply: "The abstract never mentions scores." }));
    renderCard();
    await userEvent.click(open()!);
    await userEvent.type(screen.getByLabelText(/what you think this source says/i), "Trust me.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("status")).toHaveTextContent("The abstract never mentions scores.");
    expect(screen.queryByRole("button", { name: "Use this verdict" })).toBeNull();
  });

  test("says it is working while the answer is out, and shows an error if it fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api");
    let arrive!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => (arrive = r))));
    renderCard();
    await userEvent.click(open()!);
    await userEvent.type(screen.getByLabelText(/what you think this source says/i), "Argument.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByRole("status")).toHaveTextContent("Weighing your argument");
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    arrive(new Response(JSON.stringify({ detail: "Topple has no abstract for this source. You can paste a passage instead." }), { status: 404 }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no abstract for this source");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });
});

describe("a verdict that came from an argument", () => {
  test("is stored with its quote, applies to the edge, and is read back", () => {
    const g = graph();
    g.overrides = [argueOverride(["r1", "c1"], "supported", QUOTE)];
    expect(argueQuote(g, ["r1", "c1"])).toBe(QUOTE);
    expect(applyOverrides(g).graph.edges[0].verdict).toBe("supported");
    expect(argueQuote(graph(), ["r1", "c1"])).toBeNull();
  });

  test("the block shows the quote and says it came after an argument", () => {
    const g = graph();
    g.overrides = [argueOverride(["r1", "c1"], "supported", QUOTE)];
    renderCard(g);
    expect(screen.getByText(`“${QUOTE}”`)).toBeInTheDocument();
    expect(screen.getByText(/Topple re-read it with your reasoning/)).toBeInTheDocument();
  });

  test("the exported report says where the quote came from", () => {
    const g = graph();
    g.overrides = [argueOverride(["r1", "c1"], "supported", QUOTE)];
    const state = initTower(g);
    const report = buildReport(state.graph, state.results, new Date("2026-12-06T00:00:00Z"));
    const link = report.claims.flatMap((b) => b.links).find((l) => l.quote === QUOTE);
    expect(link?.origin).toMatch(/argued/);
  });
});
