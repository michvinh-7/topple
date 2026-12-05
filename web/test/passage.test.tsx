import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { applyOverrides, sinkingSources, type Graph, type Override } from "@topple/core";
import BlockCard from "../components/BlockCard";
import { passageOverride, passageQuote } from "../lib/passage";
import { initTower } from "../lib/towerState";

const graph: Graph = {
  paper: { id: "t" },
  integrity: { status: "clean" },
  nodes: [
    { id: "r1", layer: "citation", status: "ok" },
    { id: "r2", layer: "citation", status: "retracted" },
    { id: "c1", layer: "claim", kind: "cited", text: "Tutoring improves exam scores." },
  ],
  edges: [
    { from: "r1", to: "c1", role: "central", verdict: "partly", evidence: { quote: "Abstract words.", source: "abstract" } },
    { from: "r2", to: "c1", role: "context", verdict: "partly" },
  ],
  overrides: [],
  pulled: [],
};

const PASTED = "In our trial, tutoring raised exam scores.";
const withOps = (...ops: Override[]): Graph => ({ ...graph, overrides: ops });
const answer = (body: object, status = 200) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));

function renderCard(g: Graph = graph) {
  const onApply = vi.fn();
  const state = initTower(g);
  render(
    <BlockCard state={state} id="c1" sinking={sinkingSources(state.graph, state.results, "c1")}
      onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={onApply} />,
  );
  return { onApply };
}

async function paste(text: string) {
  await userEvent.click(screen.getByRole("button", { name: "Check a passage" }));
  await userEvent.type(screen.getByRole("textbox", { name: /passage from this source/i }), text);
  await userEvent.click(screen.getByRole("button", { name: "Check" }));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("passage override", () => {
  const op = passageOverride(["r1", "c1"], "supported", PASTED);

  test("changes the verdict and carries the quote", () => {
    expect(applyOverrides(withOps(op)).graph.edges[0].verdict).toBe("supported");
    expect(passageQuote(withOps(op), ["r1", "c1"])).toBe(PASTED);
    expect(passageQuote(withOps(op), ["r2", "c1"])).toBeNull();
  });

  test("stops speaking for the link once someone changes the verdict again", () => {
    const later: Override = { op: "set_verdict", by: "user", edge: ["r1", "c1"], verdict: "partly" };
    expect(passageQuote(withOps(op, later), ["r1", "c1"])).toBeNull();
  });
});

describe("checking a passage in the block card", () => {
  test("is offered only where there is a server, and never for a retracted source", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    renderCard();
    expect(screen.queryByRole("button", { name: "Check a passage" })).toBeNull();
  });

  test("is offered once for the healthy uncertain link", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    renderCard();
    expect(screen.getAllByRole("button", { name: "Check a passage" })).toHaveLength(1);
  });

  test("shows the answer and changes nothing until the reader accepts it", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test/");
    const fetch = answer({ verdict: "supported", quote: PASTED, reason: "Stated." });
    vi.stubGlobal("fetch", fetch);
    const { onApply } = renderCard();
    await paste(PASTED);
    expect(await screen.findByText(`“${PASTED}”`)).toBeInTheDocument();
    expect(fetch.mock.calls[0][0]).toBe("http://api.test/claims/passage");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ claim: "Tutoring improves exam scores.", passage: PASTED });
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Use this verdict" }));
    expect(onApply).toHaveBeenCalledWith([passageOverride(["r1", "c1"], "supported", PASTED)]);
  });

  test("a passage that settles nothing cannot be applied", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    vi.stubGlobal("fetch", answer({ verdict: "cant_verify", quote: null, reason: "Different topic." }));
    renderCard();
    await paste("Unrelated words.");
    expect(await screen.findByText(/nothing changes/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use this verdict" })).toBeNull();
  });

  test("shows the server's reason when the check fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    vi.stubGlobal("fetch", answer({ detail: "Daily checking budget reached" }, 503));
    renderCard();
    await paste(PASTED);
    expect(await screen.findByRole("alert")).toHaveTextContent("Daily checking budget reached");
  });

  test("an applied verdict shows the reader's quote, labelled, in place of the abstract's", () => {
    renderCard(withOps(passageOverride(["r1", "c1"], "supported", PASTED)));
    expect(screen.getByText(`“${PASTED}”`)).toBeInTheDocument();
    expect(screen.getByText(/can't confirm it comes from this source/i)).toBeInTheDocument();
    expect(screen.queryByText("“Abstract words.”")).toBeNull();
  });
});
