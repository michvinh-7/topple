import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { sinkingSources, type Edge, type Graph, type GraphNode } from "@topple/core";
import BlockCard from "../components/BlockCard";
import Legend from "../components/Legend";
import Tower from "../components/Tower";
import { READ_TOGETHER, readTogether } from "../lib/readTogether";
import { initTower, useTower } from "../lib/towerState";
import { demo } from "./fixtures";

type Source = [status: string, verdict: string];

function graph(...sources: Source[]): Graph {
  const nodes = [
    ...sources.map(([status], i) => ({ id: `s${i}`, layer: "citation", label: `Source ${i}`, status })),
    { id: "claim", layer: "claim", kind: "cited", text: "One sentence citing several sources." },
    { id: "end", layer: "conclusion", text: "A finding." },
  ] as GraphNode[];
  const edges = [
    ...sources.map(([, verdict], i) => ({ from: `s${i}`, to: "claim", role: "context", verdict })),
    { from: "claim", to: "end", role: "central" },
  ] as Edge[];
  return { ...demo, nodes, edges, overrides: [], pulled: [] };
}

const marked = (g: Graph) => readTogether(g, "claim", initTower(g).results.claim);
const two = graph(["ok", "partly"], ["ok", "partly"]);

describe("the rule", () => {
  test.each([
    ["two sources, each partly", two],
    ["one partly and one that cannot be verified", graph(["ok", "partly"], ["ok", "cant_verify"])],
  ])("marks %s", (_, g) => expect(marked(g)).toBe(true));

  test.each([
    ["a single source", graph(["ok", "partly"])],
    ["a claim that holds", graph(["ok", "supported"], ["ok", "supported"])],
    ["none graded partly", graph(["ok", "supported"], ["unresolved", "cant_verify"], ["corrected", "supported"])],
    ["a contradicting source", graph(["ok", "partly"], ["ok", "contradicted"])],
    ["a retracted source", graph(["ok", "partly"], ["retracted", "partly"])],
    ["a corrected source", graph(["ok", "partly"], ["corrected", "partly"])],
    ["a source that was not found", graph(["ok", "partly"], ["not_found", "cant_verify"])],
  ])("leaves %s unmarked", (_, g) => expect(marked(g)).toBe(false));

  test("never marks a source or a conclusion, or a claim with a pulled source", () => {
    const results = initTower(two).results;
    expect(readTogether(two, "end", results.end)).toBe(false);
    expect(readTogether(two, "s0", results.s0)).toBe(false);
    expect(marked({ ...two, pulled: ["s0"] })).toBe(false);
  });

  test("changes no score", () => {
    expect(initTower(two).results.claim.state).toBe("wobbling");
  });
});

function Harness({ g }: { g: Graph }) {
  return <Tower state={useTower(g)} selected={null} onSelect={() => {}} onPull={() => {}} />;
}

test("a marked block carries a symbol, a tooltip and a spoken hint, and stays yellow", () => {
  render(<Harness g={two} />);
  const block = document.querySelector('[data-id="claim"]')!;
  expect(block.querySelector("[data-read-together]")).not.toBeNull();
  fireEvent.mouseEnter(block);
  expect(screen.getByTestId("block-tip")).toHaveTextContent(READ_TOGETHER);
  expect(block.getAttribute("aria-label")).toContain("wobbling, read its sources together");
  expect(document.querySelector('[data-id="end"] [data-read-together]')).toBeNull();
});

test("the detail panel says it too, for screens with no hover", () => {
  const state = initTower(two);
  render(
    <BlockCard state={state} id="claim" sinking={sinkingSources(state.graph, state.results, "claim")}
      onPull={() => {}} onRestore={() => {}} onClose={() => {}} onApply={() => {}} />,
  );
  expect(screen.getByText(READ_TOGETHER)).toBeInTheDocument();
});

test("the legend explains the symbol", () => {
  render(<Legend />);
  expect(screen.getByText("Magnifier: read the sources together")).toBeInTheDocument();
});
